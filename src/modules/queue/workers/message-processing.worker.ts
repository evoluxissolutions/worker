import { ConversationStatus } from '@prisma/client';
import { Worker } from 'bullmq';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { getRedisConnection, QUEUES, aiResponseQueue } from '@/modules/queue/queue';
import { runAutomationPipeline } from '@/modules/automation/automation.service';
import { emitRealtimeEvent } from '@/modules/realtime/socket.server';
import { SOCKET_EVENTS } from '@/modules/realtime/socket.events';

type MessageProcessingJob = {
  messageId: string;
  conversationId: string;
  companyId: string;
};

export const messageProcessingWorker = new Worker<MessageProcessingJob>(
  QUEUES.messageProcessing,
  async (job) => {
    const message = await prisma.message.findUniqueOrThrow({
      where: { id: job.data.messageId },
      include: {
        conversation: true
      }
    });

    if (
      message.conversation.status === ConversationStatus.FINISHED ||
      message.conversation.status === ConversationStatus.BLOCKED
    ) {
      logger.info('Skipping finished or blocked conversation', {
        conversationId: message.conversationId
      });
      return;
    }

    const result = await runAutomationPipeline({
      companyId: job.data.companyId,
      conversationId: job.data.conversationId,
      latestMessage: message.content,
      aiEnabled: message.conversation.aiEnabled,
      assignedToId: message.conversation.assignedToId
    });

    if (result.shouldTransferToHuman) {
      const updated = await prisma.conversation.update({
        where: { id: job.data.conversationId },
        data: {
          status: ConversationStatus.WAITING_HUMAN,
          aiEnabled: false,
          assignedToId: null
        }
      });

      emitRealtimeEvent(job.data.companyId, SOCKET_EVENTS.aiDisabled, updated);
      return;
    }

    const canAiReply =
      message.conversation.aiEnabled &&
      !message.conversation.assignedToId &&
      message.conversation.status === ConversationStatus.AI_ACTIVE;

    if (canAiReply) {
      await aiResponseQueue.add('ai-response', {
        companyId: job.data.companyId,
        conversationId: job.data.conversationId,
        messageId: job.data.messageId
      });
    }
  },
  {
    connection: getRedisConnection(),
    concurrency: 10
  }
);

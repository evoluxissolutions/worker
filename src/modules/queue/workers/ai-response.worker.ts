import { ConversationStatus, MessageSenderType } from '@prisma/client';
import { Worker } from 'bullmq';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { getRedisConnection, QUEUES, whatsappSendQueue } from '@/modules/queue/queue';
import { buildAIInput, generateAIReply } from '@/modules/ai/ai.service';
import { emitRealtimeEvent } from '@/modules/realtime/socket.server';
import { SOCKET_EVENTS } from '@/modules/realtime/socket.events';
import type { WhatsAppSendJob } from '@/modules/whatsapp/whatsapp.types';

type AIResponseJob = {
  companyId: string;
  conversationId: string;
  messageId: string;
};

export const aiResponseWorker = new Worker<AIResponseJob>(
  QUEUES.aiResponse,
  async (job) => {
    const conversation = await prisma.conversation.findUniqueOrThrow({
      where: { id: job.data.conversationId },
      include: { customer: true }
    });

    if (
      !conversation.aiEnabled ||
      conversation.assignedToId ||
      conversation.status !== ConversationStatus.AI_ACTIVE ||
      !conversation.whatsappInstanceId
    ) {
      logger.info('AI response skipped', { conversationId: conversation.id });
      return;
    }

    const input = await buildAIInput(conversation.id);
    const aiReply = await generateAIReply(input);

    if (aiReply.needsHuman || aiReply.confidence < 0.5) {
      const updated = await prisma.conversation.update({
        where: { id: conversation.id },
        data: {
          status: ConversationStatus.WAITING_HUMAN,
          aiEnabled: false
        }
      });

      emitRealtimeEvent(job.data.companyId, SOCKET_EVENTS.aiDisabled, {
        conversation: updated,
        reason: 'low_confidence_or_human_request',
        aiReply
      });
      return;
    }

    const sendJob: WhatsAppSendJob = {
      companyId: conversation.companyId,
      conversationId: conversation.id,
      whatsappInstanceId: conversation.whatsappInstanceId,
      to: conversation.customer.phone,
      content: aiReply.reply,
      senderType: MessageSenderType.AI
    };

    await whatsappSendQueue.add('send-ai-whatsapp-message', sendJob);
  },
  {
    connection: getRedisConnection(),
    concurrency: 4
  }
);

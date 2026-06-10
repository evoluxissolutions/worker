import { MessageStatus, MessageType, Prisma } from '@prisma/client';
import { Worker } from 'bullmq';
import { prisma } from '@/lib/prisma';
import { getRedisConnection, QUEUES } from '@/modules/queue/queue';
import { whatsappRouterService } from '@/modules/whatsapp/whatsapp-router.service';
import type { WhatsAppSendJob } from '@/modules/whatsapp/whatsapp.types';
import { emitRealtimeEvent } from '@/modules/realtime/socket.server';
import { SOCKET_EVENTS } from '@/modules/realtime/socket.events';

export const whatsappSendWorker = new Worker<WhatsAppSendJob>(
  QUEUES.whatsappSend,
  async (job) => {
    const response = await whatsappRouterService.sendTextMessage(job.data.whatsappInstanceId, {
      to: job.data.to,
      text: job.data.content
    });

    if (!response.ok) {
      if (job.data.existingMessageId) {
        await prisma.message.update({
          where: { id: job.data.existingMessageId },
          data: {
            status: MessageStatus.FAILED,
            rawPayload: response.raw as Prisma.InputJsonValue
          }
        });
      }
      throw new Error(response.error || 'WhatsApp send failed');
    }

    const message = job.data.existingMessageId
      ? await prisma.message.update({
          where: { id: job.data.existingMessageId },
          data: {
            status: MessageStatus.SENT,
            whatsappMessageId: response.providerMessageId,
            rawPayload: response.raw as Prisma.InputJsonValue
          }
        })
      : await prisma.message.create({
          data: {
            companyId: job.data.companyId,
            conversationId: job.data.conversationId,
            whatsappInstanceId: job.data.whatsappInstanceId,
            senderType: job.data.senderType,
            senderUserId: job.data.senderUserId,
            content: job.data.content,
            messageType: MessageType.TEXT,
            whatsappMessageId: response.providerMessageId,
            status: MessageStatus.SENT,
            rawPayload: response.raw as Prisma.InputJsonValue
          }
        });

    await prisma.conversation.update({
      where: { id: job.data.conversationId },
      data: { lastMessageAt: new Date() }
    });

    emitRealtimeEvent(job.data.companyId, SOCKET_EVENTS.messageSent, message);
  },
  {
    connection: getRedisConnection(),
    concurrency: 8
  }
);

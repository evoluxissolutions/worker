import { WhatsAppInstanceStatus } from '@prisma/client';
import { Worker } from 'bullmq';
import { getRedisConnection, QUEUES } from '@/modules/queue/queue';
import { updateWhatsAppInstanceStatus } from '@/modules/whatsapp/whatsapp-instance.service';

type WhatsAppInstanceStatusJob = {
  instanceId: string;
  status: WhatsAppInstanceStatus;
  phoneNumber?: string | null;
  displayName?: string | null;
  qrCode?: string | null;
  qrStatus?: string | null;
  lastError?: string | null;
};

export const whatsappInstanceStatusWorker = new Worker<WhatsAppInstanceStatusJob>(
  QUEUES.whatsappInstanceStatus,
  async (job) => {
    await updateWhatsAppInstanceStatus(job.data.instanceId, job.data.status, job.data);
  },
  {
    connection: getRedisConnection(),
    concurrency: 5
  }
);

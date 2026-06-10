import { Worker } from 'bullmq';
import { getRedisConnection, QUEUES } from '@/modules/queue/queue';
import { writeAuditLog, type AuditActionInput } from '@/modules/security/audit';

export const auditLogWorker = new Worker<AuditActionInput>(
  QUEUES.auditLog,
  async (job) => {
    await writeAuditLog(job.data);
  },
  {
    connection: getRedisConnection(),
    concurrency: 10
  }
);

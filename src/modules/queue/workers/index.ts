import { logger } from '@/lib/logger';
import { createSocketServer } from '@/modules/realtime/socket.server';
import { messageProcessingWorker } from './message-processing.worker';
import { aiResponseWorker } from './ai-response.worker';
import { whatsappSendWorker } from './whatsapp-send.worker';
import { auditLogWorker } from './audit-log.worker';
import { whatsappInstanceStatusWorker } from './whatsapp-instance-status.worker';

createSocketServer();

const workers = [
  messageProcessingWorker,
  aiResponseWorker,
  whatsappSendWorker,
  auditLogWorker,
  whatsappInstanceStatusWorker
];

for (const worker of workers) {
  worker.on('completed', (job) => {
    logger.info('Worker job completed', { queue: worker.name, jobId: job.id });
  });

  worker.on('failed', (job, error) => {
    logger.error('Worker job failed', {
      queue: worker.name,
      jobId: job?.id,
      error: error.message
    });
  });
}

logger.info('WayStack workers started');

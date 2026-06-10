import { Queue, type ConnectionOptions } from 'bullmq';
import { env } from '@/lib/env';

export const QUEUES = {
  messageProcessing: 'message-processing',
  aiResponse: 'ai-response',
  whatsappSend: 'whatsapp-send',
  auditLog: 'audit-log',
  whatsappInstanceStatus: 'whatsapp-instance-status'
} as const;

let redisConnection: ConnectionOptions | null = null;

export function getRedisConnection() {
  if (!redisConnection) {
    const url = new URL(env.REDIS_URL);
    redisConnection = {
      host: url.hostname,
      port: Number(url.port || 6379),
      username: url.username ? decodeURIComponent(url.username) : undefined,
      password: url.password ? decodeURIComponent(url.password) : undefined,
      db: url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0,
      maxRetriesPerRequest: null
    };
  }

  return redisConnection;
}

const defaultJobOptions = {
  attempts: 3,
  backoff: { type: 'exponential' as const, delay: 1000 },
  removeOnComplete: 1000,
  removeOnFail: 5000
};

export const messageProcessingQueue = new Queue(QUEUES.messageProcessing, {
  connection: getRedisConnection(),
  defaultJobOptions
});

export const aiResponseQueue = new Queue(QUEUES.aiResponse, {
  connection: getRedisConnection(),
  defaultJobOptions
});

export const whatsappSendQueue = new Queue(QUEUES.whatsappSend, {
  connection: getRedisConnection(),
  defaultJobOptions
});

export const auditLogQueue = new Queue(QUEUES.auditLog, {
  connection: getRedisConnection(),
  defaultJobOptions
});

export const whatsappInstanceStatusQueue = new Queue(QUEUES.whatsappInstanceStatus, {
  connection: getRedisConnection(),
  defaultJobOptions
});

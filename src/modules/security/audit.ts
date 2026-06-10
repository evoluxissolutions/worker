import { prisma } from '@/lib/prisma';

export type AuditActionInput = {
  companyId?: string | null;
  userId?: string | null;
  action: string;
  entity?: string | null;
  entityId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

export async function writeAuditLog(input: AuditActionInput) {
  await prisma.auditLog.create({
    data: {
      companyId: input.companyId,
      userId: input.userId,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent
    }
  });
}

export async function enqueueAuditLog(input: AuditActionInput) {
  if (process.env.REDIS_DISABLED === 'true') {
    await writeAuditLog(input);
    return;
  }

  try {
    const { auditLogQueue } = await import('@/modules/queue/queue');

    await auditLogQueue.add('audit-log', input, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: 1000,
      removeOnFail: 5000
    });
  } catch {
    await writeAuditLog(input);
  }
}

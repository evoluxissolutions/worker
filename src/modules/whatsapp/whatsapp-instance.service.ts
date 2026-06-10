import {
  Prisma,
  WhatsAppInstanceStatus,
  WhatsAppInstanceType,
  type UserRole
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { env } from '@/lib/env';
import { encryptSecret } from '@/modules/security/crypto';
import { canManageWhatsAppInstances } from '@/modules/security/permissions';
import type { CreateWhatsAppInstanceInput } from './whatsapp.validation';
import type { WhatsAppInstancePublic } from './whatsapp.types';

function toPublicInstance(instance: {
  id: string;
  name: string;
  type: WhatsAppInstanceType;
  status: WhatsAppInstanceStatus;
  phoneNumber: string | null;
  displayName: string | null;
  isDefault: boolean;
  lastConnectedAt: Date | null;
  lastDisconnectedAt: Date | null;
  lastError: string | null;
  createdAt: Date;
  updatedAt: Date;
}): WhatsAppInstancePublic {
  return instance;
}

async function resetDefault(companyId: string, tx: Prisma.TransactionClient = prisma) {
  await tx.whatsAppInstance.updateMany({
    where: { companyId, isDefault: true },
    data: { isDefault: false }
  });
}

export async function listWhatsAppInstances(companyId: string) {
  const instances = await prisma.whatsAppInstance.findMany({
    where: { companyId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }]
  });

  return instances.map(toPublicInstance);
}

export async function getWhatsAppInstance(instanceId: string, companyId?: string) {
  return prisma.whatsAppInstance.findFirst({
    where: {
      id: instanceId,
      ...(companyId ? { companyId } : {})
    }
  });
}

export async function createWhatsAppInstance(
  companyId: string,
  role: UserRole,
  input: CreateWhatsAppInstanceInput
) {
  if (!canManageWhatsAppInstances(role)) {
    throw new Error('Apenas ADMIN pode gerenciar conexoes WhatsApp.');
  }

  if (input.type === 'QR_CODE' && !env.ALLOW_QR_PROVIDER) {
    throw new Error('Provider por QR Code esta desativado neste ambiente.');
  }

  return prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await resetDefault(companyId, tx);
    }

    const instance =
      input.type === 'CLOUD_API'
        ? await tx.whatsAppInstance.create({
            data: {
              companyId,
              name: input.name,
              type: WhatsAppInstanceType.CLOUD_API,
              status: WhatsAppInstanceStatus.PENDING,
              isDefault: Boolean(input.isDefault),
              cloudPhoneNumberId: input.cloudPhoneNumberId,
              cloudBusinessAccountId: input.cloudBusinessAccountId,
              cloudAccessTokenEncrypted: encryptSecret(input.cloudAccessToken),
              cloudVerifyTokenEncrypted: encryptSecret(input.cloudVerifyToken),
              cloudAppSecretEncrypted: encryptSecret(input.cloudAppSecret)
            }
          })
        : await tx.whatsAppInstance.create({
            data: {
              companyId,
              name: input.name,
              type: WhatsAppInstanceType.QR_CODE,
              status: WhatsAppInstanceStatus.PENDING,
              isDefault: Boolean(input.isDefault),
              qrSessionId: crypto.randomUUID()
            }
          });

    return toPublicInstance(instance);
  });
}

export async function updateWhatsAppInstanceStatus(
  instanceId: string,
  status: WhatsAppInstanceStatus,
  data?: {
    phoneNumber?: string | null;
    displayName?: string | null;
    qrCode?: string | null;
    qrStatus?: string | null;
    lastError?: string | null;
  }
) {
  return prisma.whatsAppInstance.update({
    where: { id: instanceId },
    data: {
      status,
      phoneNumber: data?.phoneNumber,
      displayName: data?.displayName,
      qrCode: data?.qrCode,
      qrStatus: data?.qrStatus,
      lastError: data?.lastError,
      lastConnectedAt: status === WhatsAppInstanceStatus.CONNECTED ? new Date() : undefined,
      lastDisconnectedAt: status === WhatsAppInstanceStatus.DISCONNECTED ? new Date() : undefined
    }
  });
}

export async function deleteWhatsAppInstance(companyId: string, role: UserRole, instanceId: string) {
  if (!canManageWhatsAppInstances(role)) {
    throw new Error('Apenas ADMIN pode excluir conexoes WhatsApp.');
  }

  await prisma.whatsAppInstance.delete({
    where: {
      id: instanceId,
      companyId
    }
  });
}

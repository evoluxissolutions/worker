import { MessageType, WhatsAppInstanceStatus, WhatsAppInstanceType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { emitRealtimeEvent } from '@/modules/realtime/socket.server';
import { SOCKET_EVENTS } from '@/modules/realtime/socket.events';
import { CloudApiProvider } from './providers/cloud-api.provider';
import { QRCodeProvider } from './providers/qr-code.provider';
import type { WhatsAppProvider } from './providers/whatsapp-provider.interface';
import type {
  WhatsAppProviderResponse,
  WhatsAppRuntimeInstance,
  WhatsAppSendMediaInput,
  WhatsAppSendTemplateInput,
  WhatsAppSendTextInput
} from './whatsapp.types';

export class WhatsAppRouterService {
  private providers: Record<WhatsAppInstanceType, WhatsAppProvider> = {
    CLOUD_API: new CloudApiProvider(),
    QR_CODE: new QRCodeProvider()
  };

  private getProvider(instance: WhatsAppRuntimeInstance) {
    return this.providers[instance.type];
  }

  async getRuntimeInstance(instanceId: string) {
    const instance = await prisma.whatsAppInstance.findUnique({ where: { id: instanceId } });
    if (!instance) throw new Error('WhatsApp instance not found');
    return instance;
  }

  async sendTextMessage(instanceId: string, input: WhatsAppSendTextInput) {
    const instance = await this.getRuntimeInstance(instanceId);
    const response = await this.getProvider(instance).sendTextMessage(instance, input);
    await this.handleResponse(instance, response);
    return response;
  }

  async sendMediaMessage(instanceId: string, input: WhatsAppSendMediaInput) {
    const instance = await this.getRuntimeInstance(instanceId);
    const response = await this.getProvider(instance).sendMediaMessage(instance, input);
    await this.handleResponse(instance, response);
    return response;
  }

  async sendTemplateMessage(instanceId: string, input: WhatsAppSendTemplateInput) {
    const instance = await this.getRuntimeInstance(instanceId);
    const response = await this.getProvider(instance).sendTemplateMessage(instance, input);
    await this.handleResponse(instance, response);
    return response;
  }

  async connect(instanceId: string) {
    const instance = await this.getRuntimeInstance(instanceId);
    const status = await this.getProvider(instance).connect(instance);

    const updated = await prisma.whatsAppInstance.update({
      where: { id: instance.id },
      data: {
        status: status.status,
        phoneNumber: status.phoneNumber,
        displayName: status.displayName,
        qrCode: status.qrCode,
        qrStatus: status.qrCode ? 'WAITING_SCAN' : undefined,
        lastError: status.lastError,
        lastConnectedAt: status.status === WhatsAppInstanceStatus.CONNECTED ? new Date() : undefined
      }
    });

    emitRealtimeEvent(instance.companyId, SOCKET_EVENTS.whatsappStatus, updated);
    return updated;
  }

  async disconnect(instanceId: string) {
    const instance = await this.getRuntimeInstance(instanceId);
    const status = await this.getProvider(instance).disconnect(instance);

    const updated = await prisma.whatsAppInstance.update({
      where: { id: instance.id },
      data: {
        status: status.status,
        lastError: status.lastError,
        lastDisconnectedAt:
          status.status === WhatsAppInstanceStatus.DISCONNECTED ? new Date() : undefined
      }
    });

    emitRealtimeEvent(instance.companyId, SOCKET_EVENTS.whatsappStatus, updated);
    return updated;
  }

  async getStatus(instanceId: string) {
    const instance = await this.getRuntimeInstance(instanceId);
    const status = await this.getProvider(instance).getStatus(instance);

    const updated = await prisma.whatsAppInstance.update({
      where: { id: instance.id },
      data: {
        status: status.status,
        phoneNumber: status.phoneNumber,
        displayName: status.displayName,
        qrCode: status.qrCode,
        qrStatus: status.qrCode ? 'WAITING_SCAN' : undefined,
        lastError: status.lastError,
        lastConnectedAt: status.status === WhatsAppInstanceStatus.CONNECTED ? new Date() : undefined,
        lastDisconnectedAt:
          status.status === WhatsAppInstanceStatus.DISCONNECTED ? new Date() : undefined
      }
    });

    emitRealtimeEvent(instance.companyId, SOCKET_EVENTS.whatsappStatus, updated);
    return updated;
  }

  async markAsRead(instanceId: string, messageId: string) {
    const instance = await this.getRuntimeInstance(instanceId);
    return this.getProvider(instance).markAsRead(instance, messageId);
  }

  private async handleResponse(instance: WhatsAppRuntimeInstance, response: WhatsAppProviderResponse) {
    if (response.ok) {
      logger.info('WhatsApp message sent', {
        instanceId: instance.id,
        provider: instance.type,
        providerMessageId: response.providerMessageId
      });
      return;
    }

    logger.warn('WhatsApp provider error', {
      instanceId: instance.id,
      provider: instance.type,
      error: response.error
    });

    await prisma.whatsAppInstance.update({
      where: { id: instance.id },
      data: {
        status: WhatsAppInstanceStatus.ERROR,
        lastError: response.error || 'Unknown provider error'
      }
    });

    emitRealtimeEvent(instance.companyId, SOCKET_EVENTS.whatsappError, {
      instanceId: instance.id,
      error: response.error
    });
  }
}

export const whatsappRouterService = new WhatsAppRouterService();

export function isMediaMessageType(type: MessageType) {
  return type !== MessageType.TEXT && type !== MessageType.UNKNOWN;
}

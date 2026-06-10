import { WhatsAppInstanceStatus } from '@prisma/client';
import type {
  WhatsAppProviderResponse,
  WhatsAppProviderStatus,
  WhatsAppRuntimeInstance,
  WhatsAppSendMediaInput,
  WhatsAppSendTemplateInput,
  WhatsAppSendTextInput
} from '../whatsapp.types';
import type { WhatsAppProvider } from './whatsapp-provider.interface';
import { qrSessionManager } from '@/modules/whatsapp-qr/qr-session-manager';

export class QRCodeProvider implements WhatsAppProvider {
  async sendTextMessage(
    instance: WhatsAppRuntimeInstance,
    input: WhatsAppSendTextInput
  ): Promise<WhatsAppProviderResponse> {
    return qrSessionManager.sendText(instance.qrSessionId || instance.id, input.to, input.text);
  }

  async sendMediaMessage(
    instance: WhatsAppRuntimeInstance,
    input: WhatsAppSendMediaInput
  ): Promise<WhatsAppProviderResponse> {
    return qrSessionManager.sendMedia(instance.qrSessionId || instance.id, input);
  }

  async sendTemplateMessage(
    instance: WhatsAppRuntimeInstance,
    input: WhatsAppSendTemplateInput
  ): Promise<WhatsAppProviderResponse> {
    return qrSessionManager.sendText(
      instance.qrSessionId || instance.id,
      input.to,
      `Template: ${input.templateName}`
    );
  }

  async getStatus(instance: WhatsAppRuntimeInstance): Promise<WhatsAppProviderStatus> {
    return qrSessionManager.getStatus(instance.qrSessionId || instance.id);
  }

  async connect(instance: WhatsAppRuntimeInstance): Promise<WhatsAppProviderStatus> {
    return qrSessionManager.connect(instance.qrSessionId || instance.id);
  }

  async disconnect(instance: WhatsAppRuntimeInstance): Promise<WhatsAppProviderStatus> {
    return qrSessionManager.disconnect(instance.qrSessionId || instance.id);
  }

  async reconnect(instance: WhatsAppRuntimeInstance): Promise<WhatsAppProviderStatus> {
    await this.disconnect(instance);
    return this.connect(instance);
  }

  async markAsRead(): Promise<WhatsAppProviderResponse> {
    return { ok: true, raw: { status: WhatsAppInstanceStatus.CONNECTED } };
  }
}

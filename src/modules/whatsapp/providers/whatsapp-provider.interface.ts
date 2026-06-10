import type {
  WhatsAppProviderResponse,
  WhatsAppProviderStatus,
  WhatsAppRuntimeInstance,
  WhatsAppSendMediaInput,
  WhatsAppSendTemplateInput,
  WhatsAppSendTextInput
} from '../whatsapp.types';

export interface WhatsAppProvider {
  sendTextMessage(
    instance: WhatsAppRuntimeInstance,
    input: WhatsAppSendTextInput
  ): Promise<WhatsAppProviderResponse>;
  sendMediaMessage(
    instance: WhatsAppRuntimeInstance,
    input: WhatsAppSendMediaInput
  ): Promise<WhatsAppProviderResponse>;
  sendTemplateMessage(
    instance: WhatsAppRuntimeInstance,
    input: WhatsAppSendTemplateInput
  ): Promise<WhatsAppProviderResponse>;
  getStatus(instance: WhatsAppRuntimeInstance): Promise<WhatsAppProviderStatus>;
  connect(instance: WhatsAppRuntimeInstance): Promise<WhatsAppProviderStatus>;
  disconnect(instance: WhatsAppRuntimeInstance): Promise<WhatsAppProviderStatus>;
  reconnect(instance: WhatsAppRuntimeInstance): Promise<WhatsAppProviderStatus>;
  markAsRead(instance: WhatsAppRuntimeInstance, messageId: string): Promise<WhatsAppProviderResponse>;
}

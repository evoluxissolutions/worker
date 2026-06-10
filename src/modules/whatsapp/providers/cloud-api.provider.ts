import { MessageType, WhatsAppInstanceStatus } from '@prisma/client';
import { decryptSecret } from '@/modules/security/crypto';
import type {
  WhatsAppProviderResponse,
  WhatsAppProviderStatus,
  WhatsAppRuntimeInstance,
  WhatsAppSendMediaInput,
  WhatsAppSendTemplateInput,
  WhatsAppSendTextInput
} from '../whatsapp.types';
import type { WhatsAppProvider } from './whatsapp-provider.interface';

const GRAPH_API_BASE = 'https://graph.facebook.com/v21.0';

function getAccessToken(instance: WhatsAppRuntimeInstance) {
  if (!instance.cloudAccessTokenEncrypted) {
    throw new Error('Cloud API access token is missing');
  }

  return decryptSecret(instance.cloudAccessTokenEncrypted);
}

function getPhoneNumberId(instance: WhatsAppRuntimeInstance) {
  if (!instance.cloudPhoneNumberId) {
    throw new Error('Cloud API phone number id is missing');
  }

  return instance.cloudPhoneNumberId;
}

async function sendCloudMessage(
  instance: WhatsAppRuntimeInstance,
  payload: Record<string, unknown>
): Promise<WhatsAppProviderResponse> {
  const token = getAccessToken(instance);
  const phoneNumberId = getPhoneNumberId(instance);

  const response = await fetch(`${GRAPH_API_BASE}/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      ...payload
    })
  });

  const raw = (await response.json().catch(() => null)) as {
    messages?: Array<{ id: string }>;
    error?: { message?: string };
  } | null;

  if (!response.ok) {
    return {
      ok: false,
      error: raw?.error?.message || 'Cloud API request failed',
      raw
    };
  }

  return {
    ok: true,
    providerMessageId: raw?.messages?.[0]?.id,
    raw
  };
}

export class CloudApiProvider implements WhatsAppProvider {
  sendTextMessage(instance: WhatsAppRuntimeInstance, input: WhatsAppSendTextInput) {
    return sendCloudMessage(instance, {
      to: input.to,
      type: 'text',
      text: {
        preview_url: false,
        body: input.text
      }
    });
  }

  sendMediaMessage(instance: WhatsAppRuntimeInstance, input: WhatsAppSendMediaInput) {
    const typeMap: Partial<Record<MessageType, string>> = {
      IMAGE: 'image',
      AUDIO: 'audio',
      VIDEO: 'video',
      DOCUMENT: 'document'
    };
    const type = typeMap[input.type] || 'document';

    return sendCloudMessage(instance, {
      to: input.to,
      type,
      [type]: {
        link: input.mediaUrl,
        caption: input.caption
      }
    });
  }

  sendTemplateMessage(instance: WhatsAppRuntimeInstance, input: WhatsAppSendTemplateInput) {
    return sendCloudMessage(instance, {
      to: input.to,
      type: 'template',
      template: {
        name: input.templateName,
        language: { code: input.languageCode },
        components: input.components || []
      }
    });
  }

  async getStatus(): Promise<WhatsAppProviderStatus> {
    return { status: WhatsAppInstanceStatus.CONNECTED };
  }

  async connect(): Promise<WhatsAppProviderStatus> {
    const status = await this.getStatus();
    return { ...status, status: WhatsAppInstanceStatus.CONNECTED };
  }

  async disconnect(): Promise<WhatsAppProviderStatus> {
    return { status: WhatsAppInstanceStatus.DISCONNECTED };
  }

  async reconnect(): Promise<WhatsAppProviderStatus> {
    return this.connect();
  }

  markAsRead(instance: WhatsAppRuntimeInstance, messageId: string) {
    return sendCloudMessage(instance, {
      status: 'read',
      message_id: messageId
    });
  }
}

import type {
  MessageSenderType,
  MessageType,
  WhatsAppInstance,
  WhatsAppInstanceStatus,
  WhatsAppInstanceType
} from '@prisma/client';

export type NormalizedIncomingMessage = {
  instanceId: string;
  phone: string;
  customerName?: string | null;
  messageId: string;
  content: string;
  messageType: MessageType;
  timestamp: Date;
  rawPayload: unknown;
};

export type WhatsAppSendTextInput = {
  to: string;
  text: string;
  metadata?: Record<string, unknown>;
};

export type WhatsAppSendMediaInput = {
  to: string;
  mediaUrl: string;
  caption?: string;
  type: Exclude<MessageType, 'TEXT' | 'UNKNOWN'>;
};

export type WhatsAppSendTemplateInput = {
  to: string;
  templateName: string;
  languageCode: string;
  components?: unknown[];
};

export type WhatsAppProviderResponse = {
  ok: boolean;
  providerMessageId?: string;
  error?: string;
  raw?: unknown;
};

export type WhatsAppRuntimeInstance = Pick<
  WhatsAppInstance,
  | 'id'
  | 'companyId'
  | 'name'
  | 'type'
  | 'status'
  | 'phoneNumber'
  | 'displayName'
  | 'cloudPhoneNumberId'
  | 'cloudBusinessAccountId'
  | 'cloudAccessTokenEncrypted'
  | 'cloudVerifyTokenEncrypted'
  | 'cloudAppSecretEncrypted'
  | 'qrSessionId'
>;

export type WhatsAppProviderStatus = {
  status: WhatsAppInstanceStatus;
  phoneNumber?: string | null;
  displayName?: string | null;
  lastError?: string | null;
  qrCode?: string | null;
};

export type WhatsAppInstancePublic = {
  id: string;
  name: string;
  type: WhatsAppInstanceType;
  status: WhatsAppInstanceStatus;
  phoneNumber?: string | null;
  displayName?: string | null;
  isDefault: boolean;
  lastConnectedAt?: Date | null;
  lastDisconnectedAt?: Date | null;
  lastError?: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type WhatsAppSendJob = {
  companyId: string;
  conversationId: string;
  whatsappInstanceId: string;
  to: string;
  content: string;
  senderType: MessageSenderType;
  senderUserId?: string | null;
  existingMessageId?: string | null;
};

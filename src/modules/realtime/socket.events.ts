export const SOCKET_EVENTS = {
  conversationNew: 'conversation:new',
  conversationUpdated: 'conversation:updated',
  messageNew: 'message:new',
  messageSent: 'message:sent',
  messageRead: 'message:read',
  typingStart: 'typing:start',
  typingStop: 'typing:stop',
  aiEnabled: 'ai:enabled',
  aiDisabled: 'ai:disabled',
  attendantAssigned: 'attendant:assigned',
  conversationFinished: 'conversation:finished',
  whatsappQr: 'whatsapp:qr',
  whatsappConnected: 'whatsapp:connected',
  whatsappDisconnected: 'whatsapp:disconnected',
  whatsappError: 'whatsapp:error',
  whatsappStatus: 'whatsapp:status'
} as const;

export type SocketEventName = (typeof SOCKET_EVENTS)[keyof typeof SOCKET_EVENTS];

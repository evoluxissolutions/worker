export type AIMessageContext = {
  role: 'customer' | 'agent' | 'ai' | 'system';
  content: string;
  createdAt: Date;
};

export type AIReplyInput = {
  companyId: string;
  conversationId: string;
  customerName?: string | null;
  customerPhone: string;
  history: AIMessageContext[];
  knowledgeBase: Array<{ title: string; content: string; category?: string | null }>;
  defaultPrompt?: string | null;
  latestMessage: string;
};

export type AIReplyOutput = {
  reply: string;
  intent: string;
  confidence: number;
  needsHuman: boolean;
  summary?: string;
};

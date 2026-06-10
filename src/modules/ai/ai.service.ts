import OpenAI from 'openai';
import { MessageSenderType } from '@prisma/client';
import { env } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { buildSupportPrompt } from './ai.prompts';
import { aiReplyOutputSchema } from './ai.validation';
import type { AIReplyInput, AIReplyOutput } from './ai.types';

const HUMAN_REQUEST_PATTERNS = [
  'humano',
  'atendente',
  'pessoa real',
  'falar com alguem',
  'suporte humano',
  'quero falar com uma pessoa',
  'me passa para alguem'
];

function getOpenAIClient() {
  if (!env.OPENAI_API_KEY) return null;
  return new OpenAI({ apiKey: env.OPENAI_API_KEY });
}

export function detectHumanRequest(message: string) {
  const normalized = message.toLowerCase();
  return HUMAN_REQUEST_PATTERNS.some((pattern) => normalized.includes(pattern));
}

export function calculateConfidence(reply: string, knowledgeItems: number) {
  if (!reply.trim()) return 0;
  if (knowledgeItems === 0) return 0.45;
  return Math.min(0.9, 0.55 + knowledgeItems * 0.1);
}

export function classifyIntent(message: string) {
  const normalized = message.toLowerCase();
  if (/(preco|valor|comprar|plano|orcamento|venda)/i.test(normalized)) return 'sales';
  if (/(erro|problema|suporte|ajuda|nao funciona)/i.test(normalized)) return 'support';
  if (/(boleto|pagamento|financeiro|nota fiscal|pix)/i.test(normalized)) return 'financial';
  if (detectHumanRequest(normalized)) return 'human_request';
  return 'general';
}

export async function buildAIInput(conversationId: string): Promise<AIReplyInput> {
  const conversation = await prisma.conversation.findUniqueOrThrow({
    where: { id: conversationId },
    include: {
      customer: true,
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 12
      }
    }
  });

  const [knowledgeBase, defaultPromptSetting] = await Promise.all([
    prisma.knowledgeBase.findMany({
      where: {
        companyId: conversation.companyId,
        active: true
      },
      orderBy: { updatedAt: 'desc' },
      take: 8
    }),
    prisma.appSetting.findUnique({
      where: {
        companyId_key: {
          companyId: conversation.companyId,
          key: 'ai.defaultPrompt'
        }
      }
    })
  ]);

  const history = conversation.messages
    .slice()
    .reverse()
    .map((message) => ({
      role:
        message.senderType === MessageSenderType.CUSTOMER
          ? ('customer' as const)
          : message.senderType === MessageSenderType.AI
            ? ('ai' as const)
            : message.senderType === MessageSenderType.SYSTEM
              ? ('system' as const)
              : ('agent' as const),
      content: message.content,
      createdAt: message.createdAt
    }));

  return {
    companyId: conversation.companyId,
    conversationId,
    customerName: conversation.customer.name,
    customerPhone: conversation.customer.phone,
    history,
    knowledgeBase,
    defaultPrompt: defaultPromptSetting?.value,
    latestMessage: history.at(-1)?.content || ''
  };
}

export async function generateAIReply(input: AIReplyInput): Promise<AIReplyOutput> {
  if (detectHumanRequest(input.latestMessage)) {
    return {
      reply: 'Claro. Vou encaminhar sua conversa para um atendente humano.',
      intent: 'human_request',
      confidence: 1,
      needsHuman: true
    };
  }

  const openai = getOpenAIClient();
  if (!openai) {
    const intent = classifyIntent(input.latestMessage);
    const confidence = calculateConfidence(input.latestMessage, input.knowledgeBase.length);
    return {
      reply:
        confidence < 0.55
          ? 'Vou encaminhar sua conversa para um atendente analisar com seguranca.'
          : 'Recebi sua mensagem. Vou te ajudar com uma resposta objetiva com base nas informacoes disponiveis.',
      intent,
      confidence,
      needsHuman: confidence < 0.55
    };
  }

  const completion = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    temperature: Number(process.env.OPENAI_TEMPERATURE || 0.3),
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: buildSupportPrompt(input)
      }
    ]
  });

  const content = completion.choices[0]?.message.content || '{}';
  const parsed = aiReplyOutputSchema.safeParse(JSON.parse(content));

  if (!parsed.success) {
    return {
      reply: 'Vou encaminhar sua conversa para um atendente analisar com seguranca.',
      intent: classifyIntent(input.latestMessage),
      confidence: 0.3,
      needsHuman: true
    };
  }

  return parsed.data;
}

export async function generateSuggestedReply(conversationId: string) {
  const input = await buildAIInput(conversationId);
  return generateAIReply(input);
}

export async function summarizeConversation(conversationId: string) {
  const input = await buildAIInput(conversationId);
  const lastMessages = input.history.map((message) => message.content).join(' ');
  return lastMessages.length > 240 ? `${lastMessages.slice(0, 237)}...` : lastMessages;
}

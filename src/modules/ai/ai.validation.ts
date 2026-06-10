import { z } from 'zod';

export const aiReplyOutputSchema = z.object({
  reply: z.string().min(1),
  intent: z.string().default('general'),
  confidence: z.number().min(0).max(1).default(0.6),
  needsHuman: z.boolean().default(false),
  summary: z.string().optional()
});

export const suggestedReplySchema = z.object({
  conversationId: z.string().min(1)
});

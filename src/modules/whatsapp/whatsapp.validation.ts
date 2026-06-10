import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

export const createWhatsAppInstanceSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('CLOUD_API'),
    name: z.string().min(2).max(80),
    cloudPhoneNumberId: z.string().min(3),
    cloudBusinessAccountId: z.string().min(3),
    cloudAccessToken: z.string().min(10),
    cloudVerifyToken: z.string().min(6),
    cloudAppSecret: z.string().min(8),
    isDefault: z.boolean().optional()
  }),
  z.object({
    type: z.literal('QR_CODE'),
    name: z.string().min(2).max(80),
    isDefault: z.boolean().optional()
  })
]);

export const updateWhatsAppInstanceSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  isDefault: z.boolean().optional(),
  status: z.enum(['PENDING', 'CONNECTED', 'DISCONNECTED', 'CONNECTING', 'ERROR', 'BLOCKED']).optional()
});

export function validateMetaSignature(rawBody: string, signatureHeader: string | null, appSecret: string) {
  if (!signatureHeader?.startsWith('sha256=')) return false;

  const signature = signatureHeader.replace('sha256=', '');
  const expected = createHmac('sha256', appSecret).update(rawBody).digest('hex');

  const signatureBuffer = Buffer.from(signature, 'hex');
  const expectedBuffer = Buffer.from(expected, 'hex');

  return (
    signatureBuffer.length === expectedBuffer.length &&
    timingSafeEqual(signatureBuffer, expectedBuffer)
  );
}

export type CreateWhatsAppInstanceInput = z.infer<typeof createWhatsAppInstanceSchema>;

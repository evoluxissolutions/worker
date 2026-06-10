import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1).optional(),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  NEXTAUTH_SECRET: z
    .string()
    .min(16)
    .default('dev-secret-change-before-production'),
  APP_URL: z.string().url().default('http://localhost:3000'),
  OPENAI_API_KEY: z.string().optional(),
  ENCRYPTION_KEY: z.string().min(16).default('dev-encryption-key-change-me'),
  ALLOW_QR_PROVIDER: z
    .string()
    .optional()
    .transform((value) => value !== 'false'),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  WHATSAPP_DEFAULT_VERIFY_TOKEN: z.string().optional(),
  META_DEFAULT_APP_SECRET: z.string().optional(),
  SOCKET_PORT: z.coerce.number().default(3001),
  QR_WORKER_URL: z.string().url().default('http://localhost:3020'),
  QR_WORKER_PORT: z.coerce.number().default(3020),
  QR_SESSIONS_DIR: z.string().default('.wa-sessions'),
  QR_WORKER_AUTOSTART: z
    .string()
    .optional()
    .transform((value) => value !== 'false')
});

export const env = envSchema.parse(process.env);
export const isProduction = env.NODE_ENV === 'production';

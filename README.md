# WayStack Worker

Worker-only package for WayStack queues.

## Run

```bash
npm install
npm run prisma:generate
npm run worker
```

Required services:

- PostgreSQL through `DATABASE_URL`
- Redis through `REDIS_URL`

The worker starts these queues:

- `message-processing`
- `ai-response`
- `whatsapp-send`
- `audit-log`
- `whatsapp-instance-status`

This repository intentionally does not include the Next.js app, dashboard pages, or frontend components.

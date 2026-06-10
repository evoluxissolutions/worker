import { WhatsAppInstanceStatus } from '@prisma/client';
import type {
  WhatsAppProviderResponse,
  WhatsAppProviderStatus,
  WhatsAppSendMediaInput
} from '@/modules/whatsapp/whatsapp.types';
import { env, isProduction } from '@/lib/env';

type QRWorkerResponse<T> = T & {
  error?: string;
};

type QRWorkerGroup = {
  id: string;
  name: string;
};

type QRWorkerProcessGlobal = typeof globalThis & {
  waystackQRWorker?: {
    pid?: number;
    startedAt: string;
    exit?: {
      code: number | null;
      signal: NodeJS.Signals | null;
      at: string;
    };
  };
};

let startPromise: Promise<boolean> | null = null;
let lastAutostartError: string | null = null;

function isLocalQRWorkerUrl() {
  const url = new URL(env.QR_WORKER_URL);
  return ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function probeQRWorker(timeoutMs = 1200) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${env.QR_WORKER_URL}/health`, {
      cache: 'no-store',
      signal: controller.signal
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

async function waitForQRWorker() {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    if (await probeQRWorker()) return true;
    await sleep(750);
  }

  return false;
}

async function ensureQRWorkerStarted() {
  if (isProduction || !env.QR_WORKER_AUTOSTART || !isLocalQRWorkerUrl()) {
    return false;
  }

  if (await probeQRWorker()) return true;
  if (startPromise) return startPromise;

  startPromise = (async () => {
    try {
      const [{ spawn }, fs, path] = await Promise.all([
        import('node:child_process'),
        import('node:fs'),
        import('node:path')
      ]);
      const globalForQR = globalThis as QRWorkerProcessGlobal;

      if (globalForQR.waystackQRWorker && (await waitForQRWorker())) {
        return true;
      }

      const tsxCli = path.join(
        process.cwd(),
        'node_modules',
        'tsx',
        'dist',
        'cli.mjs'
      );
      if (!fs.existsSync(tsxCli)) {
        lastAutostartError = `Nao encontrei o runner tsx em ${tsxCli}. Rode npm install.`;
        return false;
      }

      const out = fs.openSync(
        path.join(process.cwd(), 'waystack-qr.out.log'),
        'a'
      );
      const err = fs.openSync(
        path.join(process.cwd(), 'waystack-qr.err.log'),
        'a'
      );
      const child = spawn(
        process.execPath,
        [tsxCli, 'src/modules/whatsapp-qr/qr-worker.ts'],
        {
          cwd: process.cwd(),
          detached: false,
          env: process.env,
          stdio: ['ignore', out, err],
          windowsHide: true
        }
      );

      globalForQR.waystackQRWorker = {
        pid: child.pid,
        startedAt: new Date().toISOString()
      };

      child.on('error', (error) => {
        lastAutostartError = `Falha ao iniciar QR worker: ${error.message}`;
      });

      child.on('exit', (code, signal) => {
        const trackedWorker = globalForQR.waystackQRWorker;
        if (!trackedWorker || trackedWorker.pid !== child.pid) {
          return;
        }

        trackedWorker.exit = {
          code,
          signal,
          at: new Date().toISOString()
        };
      });

      child.unref();
      const ready = await waitForQRWorker();
      if (!ready) {
        lastAutostartError =
          'Tentei iniciar o QR worker automaticamente, mas a porta 3020 nao respondeu. Veja waystack-qr.err.log.';
      }

      return ready;
    } catch (error) {
      lastAutostartError =
        error instanceof Error
          ? `Falha no auto-start do QR worker: ${error.message}`
          : 'Falha no auto-start do QR worker.';
      return false;
    } finally {
      startPromise = null;
    }
  })();

  return startPromise;
}

async function requestQRWorker<T>(
  path: string,
  options: RequestInit = {},
  retriedAfterStart = false
): Promise<QRWorkerResponse<T>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const response = await fetch(`${env.QR_WORKER_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });

    const data = (await response
      .json()
      .catch(() => ({}))) as QRWorkerResponse<T>;

    if (!response.ok) {
      return {
        ...data,
        error: data.error || 'QR worker nao respondeu corretamente.'
      };
    }

    return data;
  } catch (error) {
    if (!retriedAfterStart && (await ensureQRWorkerStarted())) {
      return requestQRWorker(path, options, true);
    }

    return {
      error:
        error instanceof Error
          ? `QR worker indisponivel em ${env.QR_WORKER_URL}. ${lastAutostartError || 'Tente Conectar novamente ou inicie com npm run qr-worker.'} Detalhe: ${error.message}`
          : `QR worker indisponivel em ${env.QR_WORKER_URL}. ${lastAutostartError || 'Tente Conectar novamente ou inicie com npm run qr-worker.'}`
    } as QRWorkerResponse<T>;
  } finally {
    clearTimeout(timeout);
  }
}

function fallbackStatus(error?: string): WhatsAppProviderStatus {
  return {
    status: WhatsAppInstanceStatus.ERROR,
    lastError: error || 'QR worker indisponivel.'
  };
}

export const qrSessionManager = {
  async connect(sessionId: string): Promise<WhatsAppProviderStatus> {
    const data = await requestQRWorker<WhatsAppProviderStatus>(
      `/sessions/${sessionId}/connect`,
      {
        method: 'POST'
      }
    );

    if (data.error) return fallbackStatus(data.error);
    return data;
  },

  async disconnect(sessionId: string): Promise<WhatsAppProviderStatus> {
    const data = await requestQRWorker<WhatsAppProviderStatus>(
      `/sessions/${sessionId}/disconnect`,
      {
        method: 'POST'
      }
    );

    if (data.error) return fallbackStatus(data.error);
    return data;
  },

  async getStatus(sessionId: string): Promise<WhatsAppProviderStatus> {
    const data = await requestQRWorker<WhatsAppProviderStatus>(
      `/sessions/${sessionId}/status`
    );

    if (data.error) return fallbackStatus(data.error);
    return data;
  },

  async listGroups(sessionId: string): Promise<QRWorkerGroup[]> {
    const data = await requestQRWorker<{ groups: QRWorkerGroup[] }>(
      `/sessions/${sessionId}/groups`
    );

    if (data.error) return [];
    return data.groups || [];
  },

  async sendText(
    sessionId: string,
    to: string,
    text: string
  ): Promise<WhatsAppProviderResponse> {
    const data = await requestQRWorker<WhatsAppProviderResponse>(
      `/sessions/${sessionId}/send-text`,
      {
        method: 'POST',
        body: JSON.stringify({ to, text })
      }
    );

    if (data.error) return { ok: false, error: data.error };
    return data;
  },

  async sendMedia(
    sessionId: string,
    input: WhatsAppSendMediaInput
  ): Promise<WhatsAppProviderResponse> {
    const data = await requestQRWorker<WhatsAppProviderResponse>(
      `/sessions/${sessionId}/send-media`,
      {
        method: 'POST',
        body: JSON.stringify(input)
      }
    );

    if (data.error) return { ok: false, error: data.error };
    return data;
  }
};

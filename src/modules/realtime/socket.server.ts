import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import type { SocketEventName } from './socket.events';

let io: Server | null = null;

export function createSocketServer() {
  if (io) return io;

  const httpServer = createServer();
  io = new Server(httpServer, {
    cors: {
      origin: env.APP_URL,
      credentials: true
    }
  });

  io.on('connection', (socket) => {
    const companyId = socket.handshake.auth.companyId as string | undefined;
    if (companyId) socket.join(`company:${companyId}`);

    socket.on('typing:start', (payload) => socket.broadcast.emit('typing:start', payload));
    socket.on('typing:stop', (payload) => socket.broadcast.emit('typing:stop', payload));
  });

  httpServer.listen(env.SOCKET_PORT, () => {
    logger.info('Socket.io server started', { port: env.SOCKET_PORT });
  });

  return io;
}

export function emitRealtimeEvent(companyId: string, event: SocketEventName, payload: unknown) {
  if (!io && process.env.NODE_ENV !== 'production') {
    logger.info('Realtime event queued without socket server', { companyId, event });
    return;
  }

  io?.to(`company:${companyId}`).emit(event, payload);
}

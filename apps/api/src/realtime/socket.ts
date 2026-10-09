import type http from 'node:http';
import {
  isStaffRole,
  type OrderRealtimeEvent,
  type RealtimeServerEvents,
  type Role,
} from '@ember-olive/shared';
import type { NextFunction, Request, Response } from 'express';
import { Server } from 'socket.io';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';
import { usersRepository } from '../modules/users/users.repository.js';
import { sessionMiddleware, sessionStore } from '../session/session.js';
import { domainEvents, type OrderChange } from './events.js';

/** Clients never send events, so nothing needs to be listened for on a socket. */
type ClientEvents = Record<string, never>;

interface SocketData {
  userId: number;
  role: Role;
  sid: string;
}

export type RealtimeServer = Server<ClientEvents, RealtimeServerEvents, ClientEvents, SocketData>;

const STAFF_ROOM = 'staff';
const userRoom = (userId: number) => `user:${userId}`;
const sessionRoom = (sid: string) => `session:${sid}`;

const toEvent = (change: OrderChange): OrderRealtimeEvent => ({
  orderNumber: change.orderNumber,
  status: change.status,
  previousStatus: change.previousStatus,
  updatedAt: change.updatedAt,
});

/**
 * Browsers always send Origin on WebSocket handshakes, which CORS does not cover, so the
 * origin is checked here (preventing cross-site WebSocket hijacking). Same-origin polling
 * requests may omit Origin; those are allowed unless the browser marks them cross-site.
 */
function isAllowedHandshake(req: http.IncomingMessage) {
  const origin = req.headers.origin?.replace(/\/$/, '');
  if (origin) return config.webOrigins.includes(origin);
  return req.headers['sec-fetch-site'] !== 'cross-site';
}

function sessionExists(sid: string) {
  return new Promise<boolean>((resolve) =>
    sessionStore.get(sid, (error, session) => resolve(!error && Boolean(session?.userId))),
  );
}

/**
 * Socket.IO for live order updates.
 *
 * - Authentication reuses the HttpOnly session cookie: the express-session middleware runs
 *   on the handshake, and only signed-in, active users may connect.
 * - Each socket joins its user's private room (and the staff room for STAFF/ADMIN), so a
 *   customer can only ever receive events about their own orders.
 * - Signing out, a password change, or an administrator changing someone's access closes
 *   the affected sockets at once; a periodic sweep also closes sockets whose session expired.
 * - Events carry no personal data. Clients refetch over REST, where RBAC applies as usual.
 */
export function attachRealtime(
  server: http.Server,
  { sweepIntervalMs = 5 * 60_000 }: { sweepIntervalMs?: number } = {},
) {
  const io: RealtimeServer = new Server(server, {
    path: '/socket.io',
    serveClient: false,
    // Clients do not send payloads; keep the buffer tiny.
    maxHttpBufferSize: 4_096,
    cors: { origin: config.webOrigins, credentials: true },
    allowRequest: (req, callback) => callback(null, isAllowedHandshake(req)),
  });

  // Run the session middleware for the initial handshake request only.
  io.engine.use(
    (req: Request & { _query?: { sid?: string } }, res: Response, next: NextFunction) => {
      if (req._query?.sid !== undefined) return next();
      return sessionMiddleware(req, res, next);
    },
  );

  io.use(async (socket, next) => {
    const req = socket.request as Request;
    const userId = req.session?.userId;
    if (!userId) return next(new Error('UNAUTHORIZED'));
    try {
      const user = await usersRepository.findById(userId);
      if (!user || !user.isActive) return next(new Error('UNAUTHORIZED'));
      socket.data = { userId: user.id, role: user.role, sid: req.sessionID };
      next();
    } catch (error) {
      logger.warn({ err: error }, 'Realtime handshake failed');
      next(new Error('UNAVAILABLE'));
    }
  });

  io.on('connection', (socket) => {
    const { userId, role, sid } = socket.data;
    const rooms = [userRoom(userId), sessionRoom(sid)];
    if (isStaffRole(role)) rooms.push(STAFF_ROOM);
    void socket.join(rooms);
    logger.debug({ userId, role }, 'Realtime client connected');
  });

  const onOrderCreated = (change: OrderChange) => {
    io.to(STAFF_ROOM).emit('order:created', toEvent(change));
  };
  const onOrderUpdated = (change: OrderChange) => {
    // One emit to both rooms: a socket in both receives the event once.
    io.to([userRoom(change.userId), STAFF_ROOM]).emit('order:updated', toEvent(change));
  };
  const onNotification = ({ userId }: { userId: number }) => {
    io.to(userRoom(userId)).emit('notification:created');
  };
  const onSessionEnded = ({ sid }: { sid: string }) => {
    io.in(sessionRoom(sid)).disconnectSockets(true);
  };
  const onSessionsRevoked = async ({
    userId,
    exceptSid,
  }: {
    userId: number;
    exceptSid?: string;
  }) => {
    const sockets = await io.in(userRoom(userId)).fetchSockets();
    for (const socket of sockets) {
      if (socket.data.sid !== exceptSid) socket.disconnect(true);
    }
  };

  domainEvents.on('order:created', onOrderCreated);
  domainEvents.on('order:updated', onOrderUpdated);
  domainEvents.on('notification:created', onNotification);
  domainEvents.on('session:ended', onSessionEnded);
  const onRevoked = (payload: { userId: number; exceptSid?: string }) =>
    void onSessionsRevoked(payload);
  domainEvents.on('user:sessions-revoked', onRevoked);

  // Sessions also end by expiring; close sockets whose session no longer exists.
  const sweep = setInterval(async () => {
    try {
      const sockets = await io.fetchSockets();
      const checked = new Map<string, Promise<boolean>>();
      for (const socket of sockets) {
        const { sid } = socket.data;
        if (!checked.has(sid)) checked.set(sid, sessionExists(sid));
        if (!(await checked.get(sid))) socket.disconnect(true);
      }
    } catch (error) {
      logger.warn({ err: error }, 'Realtime session sweep failed');
    }
  }, sweepIntervalMs);
  sweep.unref();

  return {
    io,
    async close() {
      clearInterval(sweep);
      domainEvents.off('order:created', onOrderCreated);
      domainEvents.off('order:updated', onOrderUpdated);
      domainEvents.off('notification:created', onNotification);
      domainEvents.off('session:ended', onSessionEnded);
      domainEvents.off('user:sessions-revoked', onRevoked);
      await io.close();
    },
  };
}

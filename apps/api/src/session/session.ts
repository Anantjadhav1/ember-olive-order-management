import type { Role } from '@ember-olive/shared';
import session from 'express-session';
import { config } from '../config/env.js';
import { pool } from '../db/pool.js';
import { MySqlSessionStore } from './mysql-session-store.js';

declare module 'express-session' {
  interface SessionData {
    userId: number;
    role: Role;
    /** Synchronizer token required on authenticated state-changing requests. */
    csrfToken: string;
    authenticatedAt: number;
  }
}

export const sessionStore = new MySqlSessionStore(pool, config.session.ttlMs);

/**
 * Server-side sessions: the browser only holds an opaque, signed session id in an
 * HttpOnly cookie. SameSite=Lax blocks the cookie on cross-site subrequests; Secure is on
 * in production. `rolling` refreshes the expiry on activity (an idle timeout), and
 * sessions are only created once someone signs in (saveUninitialized: false).
 */
export const sessionMiddleware = session({
  name: config.session.cookieName,
  secret: config.session.secret,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  proxy: true,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.session.secureCookie,
    maxAge: config.session.ttlMs,
    path: '/',
  },
});

import crypto from 'node:crypto';
import type { RequestHandler } from 'express';
import { config } from '../config/env.js';
import { HttpError } from '../lib/http-error.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Endpoints that skip the synchronizer-token check:
 * - login/register happen before a session (and token) exists; they are protected by
 *   the origin check below plus rate limiting.
 * - /cart/quote is a read-only price calculation with no side effects.
 */
const TOKEN_EXEMPT_PATHS = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/cart/quote',
]);

export function createCsrfToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function tokensMatch(expected: string, received: string) {
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Cross-Site Request Forgery protection, in two layers:
 *
 * 1. Origin verification for every state-changing request. Browsers attach `Origin`
 *    (and `Sec-Fetch-Site`) to cross-site requests, so a forged form or fetch from
 *    another site is rejected even before a session exists (this also stops login CSRF).
 *    Requests without either header come from non-browser clients such as Postman, which
 *    cannot be driven by a malicious web page.
 * 2. A per-session synchronizer token for authenticated requests: the API issues a random
 *    token at login, the web app keeps it in memory and echoes it in `X-CSRF-Token`.
 */
export const csrfProtection: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get('origin');
  if (origin && !config.webOrigins.includes(origin.replace(/\/$/, ''))) {
    return next(
      new HttpError(403, 'CSRF_ORIGIN', 'This request came from an origin that is not allowed.'),
    );
  }
  if (!origin && req.get('sec-fetch-site') === 'cross-site') {
    return next(new HttpError(403, 'CSRF_ORIGIN', 'Cross-site requests are not allowed.'));
  }

  const path = req.originalUrl.split('?')[0] ?? '';
  if (!req.session?.userId || TOKEN_EXEMPT_PATHS.has(path)) return next();

  const expected = req.session.csrfToken;
  const received = req.get('x-csrf-token');
  if (!expected || !received || !tokensMatch(expected, received)) {
    return next(
      new HttpError(
        403,
        'CSRF_INVALID',
        'Your session security token is missing or out of date. Please retry.',
      ),
    );
  }
  next();
};

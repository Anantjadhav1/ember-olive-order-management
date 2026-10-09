import type { Request } from 'express';
import { createCsrfToken } from '../middleware/csrf.js';
import type { UserRecord } from '../modules/users/users.repository.js';

function regenerate(req: Request) {
  return new Promise<void>((resolve, reject) =>
    req.session.regenerate((error) => (error ? reject(error) : resolve())),
  );
}

export function saveSession(req: Request) {
  return new Promise<void>((resolve, reject) =>
    req.session.save((error) => (error ? reject(error) : resolve())),
  );
}

export function destroySession(req: Request) {
  return new Promise<void>((resolve, reject) =>
    req.session.destroy((error) => (error ? reject(error) : resolve())),
  );
}

/**
 * Signs a user in. The session id is regenerated first (preventing session fixation), then
 * a fresh CSRF token is issued for the new session.
 */
export async function establishSession(req: Request, user: UserRecord): Promise<string> {
  await regenerate(req);
  req.session.userId = user.id;
  req.session.role = user.role;
  req.session.csrfToken = createCsrfToken();
  req.session.authenticatedAt = Date.now();
  await saveSession(req);
  return req.session.csrfToken;
}

/** Issues a new CSRF token for the current session (e.g. after a password change). */
export async function rotateCsrfToken(req: Request): Promise<string> {
  req.session.csrfToken = createCsrfToken();
  await saveSession(req);
  return req.session.csrfToken;
}

import type { Role } from '@ember-olive/shared';
import type { RequestHandler } from 'express';
import { forbidden, unauthorized } from '../lib/http-error.js';
import { usersRepository, type UserRecord } from '../modules/users/users.repository.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** The signed-in, active user for this request (set by loadUser). */
      user?: UserRecord;
    }
  }
}

/**
 * Resolves the session's user from the database on every request, so deactivating an
 * account or changing a role takes effect immediately rather than at the next login.
 */
export const loadUser: RequestHandler = async (req, _res, next) => {
  const userId = req.session?.userId;
  if (!userId) return next();
  const user = await usersRepository.findById(userId);
  if (!user || !user.isActive) {
    await new Promise<void>((resolve) => req.session.destroy(() => resolve()));
    return next();
  }
  req.user = user;
  if (req.session.role !== user.role) req.session.role = user.role;
  next();
};

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  next();
};

/**
 * Role-based access control. Every protected route declares the roles it accepts; the
 * check happens here on the server, regardless of what the interface shows or hides.
 */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(forbidden('Your account does not have access to this area.'));
    }
    next();
  };
}

export const requireStaff = requireRole('STAFF', 'ADMIN');
export const requireAdmin = requireRole('ADMIN');

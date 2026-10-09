import type { LoginInput, RegisterInput, SessionDto } from '@ember-olive/shared';
import type { RequestHandler } from 'express';
import { config } from '../../config/env.js';
import { destroySession, establishSession, rotateCsrfToken } from '../../lib/session-helpers.js';
import { toUserDto } from '../users/users.repository.js';
import { authService } from './auth.service.js';

export const authController = {
  register: (async (req, res) => {
    const user = await authService.register(req.body as RegisterInput);
    const csrfToken = await establishSession(req, user);
    req.log.info({ userId: user.id }, 'Customer registered');
    res.status(201).json({ data: { user: toUserDto(user), csrfToken } satisfies SessionDto });
  }) satisfies RequestHandler,

  login: (async (req, res) => {
    const user = await authService.authenticate(req.body as LoginInput);
    const csrfToken = await establishSession(req, user);
    req.log.info({ userId: user.id, role: user.role }, 'User signed in');
    res.json({ data: { user: toUserDto(user), csrfToken } satisfies SessionDto });
  }) satisfies RequestHandler,

  logout: (async (req, res) => {
    const userId = req.user?.id;
    await destroySession(req);
    res.clearCookie(config.session.cookieName, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.session.secureCookie,
      path: '/',
    });
    req.log.info({ userId }, 'User signed out');
    res.status(204).end();
  }) satisfies RequestHandler,

  /** The current user (or null). Never cached: it carries the CSRF token. */
  session: (async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!req.user) {
      res.json({ data: { user: null, csrfToken: null } satisfies SessionDto });
      return;
    }
    const csrfToken = req.session.csrfToken ?? (await rotateCsrfToken(req));
    res.json({ data: { user: toUserDto(req.user), csrfToken } satisfies SessionDto });
  }) satisfies RequestHandler,
};

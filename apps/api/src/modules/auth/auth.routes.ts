import { loginSchema, registerSchema } from '@ember-olive/shared';
import { Router } from 'express';
import { validate } from '../../lib/validation.js';
import { requireAuth } from '../../middleware/auth.js';
import { authRateLimiter } from '../../middleware/rate-limit.js';
import { authController } from './auth.controller.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  authRateLimiter,
  validate('body', registerSchema),
  authController.register,
);
authRouter.post('/login', authRateLimiter, validate('body', loginSchema), authController.login);
authRouter.post('/logout', requireAuth, authController.logout);
authRouter.get('/session', authController.session);

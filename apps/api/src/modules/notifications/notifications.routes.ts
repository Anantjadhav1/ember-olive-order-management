import { idParamSchema } from '@ember-olive/shared';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { notFound } from '../../lib/http-error.js';
import { validate } from '../../lib/validation.js';
import { requireAuth } from '../../middleware/auth.js';
import { notificationsRepository } from './notifications.repository.js';

export const notificationsListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const notificationsController = {
  list: (async (req, res) => {
    const { limit } = res.locals.query as { limit: number };
    const [items, unreadCount] = await Promise.all([
      notificationsRepository.listForUser(req.user!.id, limit),
      notificationsRepository.unreadCount(req.user!.id),
    ]);
    res.json({ data: { items, unreadCount } });
  }) satisfies RequestHandler,

  readAll: (async (req, res) => {
    await notificationsRepository.markAllRead(req.user!.id);
    res.status(204).end();
  }) satisfies RequestHandler,

  readOne: (async (req, res) => {
    const { id } = res.locals.params as { id: number };
    if (!(await notificationsRepository.markRead(req.user!.id, id))) {
      throw notFound('Notification not found.');
    }
    res.status(204).end();
  }) satisfies RequestHandler,
};

/** In-app notifications for the signed-in user only. */
export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);
notificationsRouter.get(
  '/',
  validate('query', notificationsListQuerySchema),
  notificationsController.list,
);
notificationsRouter.post('/read-all', notificationsController.readAll);
notificationsRouter.patch(
  '/:id/read',
  validate('params', idParamSchema),
  notificationsController.readOne,
);

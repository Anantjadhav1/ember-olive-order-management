import {
  adminMenuQuerySchema,
  availabilitySchema,
  idParamSchema,
  menuItemInputSchema,
  menuQuerySchema,
} from '@ember-olive/shared';
import { Router } from 'express';
import { validate } from '../../lib/validation.js';
import { requireAdmin, requireStaff } from '../../middleware/auth.js';
import { menuController } from './menu.controller.js';

/** Public catalogue. */
export const menuRouter = Router();
menuRouter.get('/', validate('query', menuQuerySchema), menuController.list);
menuRouter.get('/:slug', menuController.detail);

/**
 * Back-office catalogue. Staff can read it and mark dishes sold out or back in stock
 * (a kitchen task); only administrators can create, edit, archive or restore dishes.
 */
export const adminMenuRouter = Router();
adminMenuRouter.get(
  '/',
  requireStaff,
  validate('query', adminMenuQuerySchema),
  menuController.adminList,
);
adminMenuRouter.get(
  '/:id',
  requireStaff,
  validate('params', idParamSchema),
  menuController.adminDetail,
);
adminMenuRouter.post(
  '/',
  requireAdmin,
  validate('body', menuItemInputSchema),
  menuController.create,
);
adminMenuRouter.patch(
  '/:id',
  requireAdmin,
  validate('params', idParamSchema),
  validate('body', menuItemInputSchema),
  menuController.update,
);
adminMenuRouter.patch(
  '/:id/availability',
  requireStaff,
  validate('params', idParamSchema),
  validate('body', availabilitySchema),
  menuController.setAvailability,
);
adminMenuRouter.delete(
  '/:id',
  requireAdmin,
  validate('params', idParamSchema),
  menuController.archive,
);
adminMenuRouter.post(
  '/:id/restore',
  requireAdmin,
  validate('params', idParamSchema),
  menuController.restore,
);

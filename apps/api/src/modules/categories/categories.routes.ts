import { categoryInputSchema, idParamSchema } from '@ember-olive/shared';
import { Router } from 'express';
import { validate } from '../../lib/validation.js';
import { requireAdmin, requireStaff } from '../../middleware/auth.js';
import { categoriesController } from './categories.controller.js';

/** Public: active categories with dish counts. */
export const categoriesRouter = Router();
categoriesRouter.get('/', categoriesController.listPublic);

/** Admin: all categories (including hidden ones) and CRUD. Staff may read. */
export const adminCategoriesRouter = Router();
adminCategoriesRouter.get('/', requireStaff, categoriesController.listAll);
adminCategoriesRouter.post(
  '/',
  requireAdmin,
  validate('body', categoryInputSchema),
  categoriesController.create,
);
adminCategoriesRouter.patch(
  '/:id',
  requireAdmin,
  validate('params', idParamSchema),
  validate('body', categoryInputSchema),
  categoriesController.update,
);
adminCategoriesRouter.delete(
  '/:id',
  requireAdmin,
  validate('params', idParamSchema),
  categoriesController.remove,
);

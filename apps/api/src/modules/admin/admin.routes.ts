import {
  adminUpdateUserSchema,
  dashboardQuerySchema,
  idParamSchema,
  orderNumberParamSchema,
  ROLES,
  staffOrdersQuerySchema,
  updateOrderStatusSchema,
} from '@ember-olive/shared';
import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../lib/validation.js';
import { requireAdmin, requireStaff } from '../../middleware/auth.js';
import { analyticsController } from '../analytics/analytics.controller.js';
import { adminCategoriesRouter } from '../categories/categories.routes.js';
import { adminMenuRouter } from '../menu/menu.routes.js';
import { adminOrdersController } from '../orders/orders.admin.controller.js';
import { adminUsersController } from '../users/admin-users.controller.js';

export const adminUsersQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
  role: z.enum(ROLES).optional(),
  page: z.coerce.number().int().min(1).max(1_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

/**
 * The back-office API. Every route requires at least STAFF here (customers receive 403,
 * anonymous callers 401); individual routes then narrow access further, e.g. menu
 * editing, revenue and team management are ADMIN-only.
 */
export const adminRouter = Router();
adminRouter.use(requireStaff);

adminRouter.use('/categories', adminCategoriesRouter);
adminRouter.use('/menu-items', adminMenuRouter);

adminRouter.get(
  '/dashboard',
  validate('query', dashboardQuerySchema),
  analyticsController.dashboard,
);

adminRouter.get('/orders', validate('query', staffOrdersQuerySchema), adminOrdersController.list);
adminRouter.get('/orders/board', adminOrdersController.board);
adminRouter.get(
  '/orders/:orderNumber',
  validate('params', orderNumberParamSchema),
  adminOrdersController.detail,
);
adminRouter.patch(
  '/orders/:orderNumber/status',
  validate('params', orderNumberParamSchema),
  validate('body', updateOrderStatusSchema),
  adminOrdersController.updateStatus,
);

adminRouter.get(
  '/users',
  requireAdmin,
  validate('query', adminUsersQuerySchema),
  adminUsersController.list,
);
adminRouter.patch(
  '/users/:id',
  requireAdmin,
  validate('params', idParamSchema),
  validate('body', adminUpdateUserSchema),
  adminUsersController.update,
);

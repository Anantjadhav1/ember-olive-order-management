import { Router } from 'express';
import { requireStaff } from '../../middleware/auth.js';
import { adminCategoriesRouter } from '../categories/categories.routes.js';
import { adminMenuRouter } from '../menu/menu.routes.js';

/**
 * The back-office API. Every route requires at least STAFF here (customers receive 403,
 * anonymous callers 401); individual routes then narrow access further, e.g. menu
 * editing is ADMIN-only.
 */
export const adminRouter = Router();
adminRouter.use(requireStaff);
adminRouter.use('/categories', adminCategoriesRouter);
adminRouter.use('/menu-items', adminMenuRouter);

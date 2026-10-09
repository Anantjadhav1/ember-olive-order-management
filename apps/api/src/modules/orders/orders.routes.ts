import {
  cancelOrderSchema,
  customerOrdersQuerySchema,
  orderNumberParamSchema,
  placeOrderSchema,
} from '@ember-olive/shared';
import { Router } from 'express';
import { validate } from '../../lib/validation.js';
import { requireAuth } from '../../middleware/auth.js';
import { ordersController } from './orders.controller.js';

/** Customer order endpoints. Ownership is checked in the service for every order. */
export const ordersRouter = Router();
ordersRouter.use(requireAuth);

ordersRouter.post('/', validate('body', placeOrderSchema), ordersController.place);
ordersRouter.get('/', validate('query', customerOrdersQuerySchema), ordersController.listMine);
ordersRouter.get(
  '/:orderNumber',
  validate('params', orderNumberParamSchema),
  ordersController.detail,
);
ordersRouter.post(
  '/:orderNumber/cancel',
  validate('params', orderNumberParamSchema),
  validate('body', cancelOrderSchema),
  ordersController.cancel,
);

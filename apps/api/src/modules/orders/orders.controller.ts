import type { CancelOrderInput, PlaceOrderData } from '@ember-olive/shared';
import type { RequestHandler } from 'express';
import { ordersService } from './orders.service.js';

const orderNumberOf = (res: Parameters<RequestHandler>[1]) =>
  (res.locals.params as { orderNumber: string }).orderNumber;

export const ordersController = {
  place: (async (req, res) => {
    const { order, created } = await ordersService.place(req.user!, req.body as PlaceOrderData);
    if (created)
      req.log.info({ orderNumber: order.orderNumber, userId: req.user!.id }, 'Order placed');
    res.status(created ? 201 : 200).json({ data: order });
  }) satisfies RequestHandler,

  listMine: (async (req, res) => {
    const { page, pageSize } = res.locals.query as { page: number; pageSize: number };
    res.json(await ordersService.listMine(req.user!.id, page, pageSize));
  }) satisfies RequestHandler,

  detail: (async (req, res) => {
    res.json({ data: await ordersService.getForActor(req.user!, orderNumberOf(res)) });
  }) satisfies RequestHandler,

  cancel: (async (req, res) => {
    const { reason } = req.body as CancelOrderInput;
    const order = await ordersService.transition(
      req.user!,
      orderNumberOf(res),
      'CANCELLED',
      reason,
    );
    req.log.info({ orderNumber: order.orderNumber, by: req.user!.id }, 'Order cancelled');
    res.json({ data: order });
  }) satisfies RequestHandler,
};

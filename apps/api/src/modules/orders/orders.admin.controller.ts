import type { StaffOrdersQuery, UpdateOrderStatusInput } from '@ember-olive/shared';
import type { RequestHandler } from 'express';
import { ordersService } from './orders.service.js';
import { staffOrdersRepository } from './orders.staff.repository.js';

const orderNumberOf = (res: Parameters<RequestHandler>[1]) =>
  (res.locals.params as { orderNumber: string }).orderNumber;

export const adminOrdersController = {
  list: (async (_req, res) => {
    const query = res.locals.query as StaffOrdersQuery;
    const { orders, total } = await staffOrdersRepository.list(query);
    res.json({
      data: orders,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      },
    });
  }) satisfies RequestHandler,

  board: (async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ data: await staffOrdersRepository.board() });
  }) satisfies RequestHandler,

  detail: (async (req, res) => {
    res.json({ data: await ordersService.getForActor(req.user!, orderNumberOf(res)) });
  }) satisfies RequestHandler,

  updateStatus: (async (req, res) => {
    const { status, note } = req.body as UpdateOrderStatusInput;
    const order = await ordersService.transition(req.user!, orderNumberOf(res), status, note);
    req.log.info(
      { orderNumber: order.orderNumber, status, by: req.user!.id },
      'Order status updated',
    );
    res.json({ data: order });
  }) satisfies RequestHandler,
};

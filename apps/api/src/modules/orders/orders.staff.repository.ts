import {
  ACTIVE_ORDER_STATUSES,
  toMinor,
  type OrderStatus,
  type StaffOrdersQuery,
} from '@ember-olive/shared';
import { pool, select, type SqlParams } from '../../db/pool.js';
import { addDays, restaurantDateToUtc } from '../../lib/time.js';
import { SUMMARY_COLUMNS, toSummary } from './orders.repository.js';

export interface BoardOrder {
  orderNumber: string;
  status: OrderStatus;
  customerName: string;
  placedAt: string;
  statusChangedAt: string;
  totalMinor: number;
  deliveryInstructions: string | null;
  items: Array<{ name: string; quantity: number; options: string[]; notes: string | null }>;
}

export const staffOrdersRepository = {
  /** Filterable order queue for the back office. */
  async list(query: StaffOrdersQuery) {
    const where: string[] = [];
    const params: SqlParams = [];
    const statuses = query.status.flatMap((status) =>
      status === 'ACTIVE' ? ACTIVE_ORDER_STATUSES : [status],
    );
    if (statuses.length) {
      where.push('o.status IN (?)');
      params.push([...new Set(statuses)]);
    }
    if (query.search) {
      where.push('(o.order_number LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ?)');
      const term = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`;
      params.push(term, term, term);
    }
    if (query.from) {
      where.push('o.placed_at >= ?');
      params.push(restaurantDateToUtc(query.from));
    }
    if (query.to) {
      where.push('o.placed_at < ?');
      params.push(addDays(restaurantDateToUtc(query.to), 1));
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const order = query.sort === 'oldest' ? 'ASC' : 'DESC';
    const [count] = await select<{ total: number }>(
      pool,
      `SELECT COUNT(*) AS total FROM orders o ${whereSql}`,
      params,
    );
    const rows = await select<Parameters<typeof toSummary>[0]>(
      pool,
      `SELECT ${SUMMARY_COLUMNS} FROM orders o ${whereSql} ORDER BY o.placed_at ${order} LIMIT ? OFFSET ?`,
      [...params, query.pageSize, (query.page - 1) * query.pageSize],
    );
    return { orders: rows.map(toSummary), total: Number(count?.total ?? 0) };
  },

  /** Every active order with what the kitchen needs to cook it, oldest first. */
  async board(): Promise<BoardOrder[]> {
    const orders = await select<{
      id: number;
      order_number: string;
      status: OrderStatus;
      customer_name: string;
      placed_at: Date;
      total: string;
      delivery_instructions: string | null;
      status_changed_at: Date | null;
    }>(
      pool,
      `SELECT o.id, o.order_number, o.status, o.customer_name, o.placed_at, o.total, o.delivery_instructions,
              (SELECT MAX(e.created_at) FROM order_status_events e WHERE e.order_id = o.id) AS status_changed_at
         FROM orders o
        WHERE o.status IN (?)
        ORDER BY o.placed_at ASC`,
      [[...ACTIVE_ORDER_STATUSES]],
    );
    if (!orders.length) return [];
    const items = await select<{
      id: number;
      order_id: number;
      item_name: string;
      quantity: number;
      special_instructions: string | null;
    }>(
      pool,
      `SELECT id, order_id, item_name, quantity, special_instructions
         FROM order_items WHERE order_id IN (?) ORDER BY id`,
      [orders.map((order) => Number(order.id))],
    );
    const options = items.length
      ? await select<{ order_item_id: number; option_name: string }>(
          pool,
          'SELECT order_item_id, option_name FROM order_item_options WHERE order_item_id IN (?) ORDER BY id',
          [items.map((item) => Number(item.id))],
        )
      : [];
    return orders.map((order) => ({
      orderNumber: order.order_number,
      status: order.status,
      customerName: order.customer_name,
      placedAt: order.placed_at.toISOString(),
      statusChangedAt: (order.status_changed_at ?? order.placed_at).toISOString(),
      totalMinor: toMinor(order.total),
      deliveryInstructions: order.delivery_instructions,
      items: items
        .filter((item) => Number(item.order_id) === Number(order.id))
        .map((item) => ({
          name: item.item_name,
          quantity: Number(item.quantity),
          notes: item.special_instructions,
          options: options
            .filter((option) => Number(option.order_item_id) === Number(item.id))
            .map((option) => option.option_name),
        })),
    }));
  },
};

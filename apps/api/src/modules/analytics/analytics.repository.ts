import { toMinor, type OrderStatus } from '@ember-olive/shared';
import { pool, select } from '../../db/pool.js';
import { localDateSql } from '../../lib/time.js';

/**
 * Dashboard figures, computed from the orders tables with SQL aggregates. Nothing here is
 * hard-coded: seed data simply gives the queries something to count.
 *
 * Revenue only counts DELIVERED orders (the ones actually paid for on delivery).
 */
export const analyticsRepository = {
  async liveCounts(todayStart: Date) {
    const [row] = await select<{
      orders_today: number;
      awaiting: number;
      in_kitchen: number;
      out_for_delivery: number;
    }>(
      pool,
      `SELECT
         SUM(placed_at >= ?) AS orders_today,
         SUM(status = 'PLACED') AS awaiting,
         SUM(status IN ('CONFIRMED', 'PREPARING', 'READY')) AS in_kitchen,
         SUM(status = 'OUT_FOR_DELIVERY') AS out_for_delivery
       FROM orders`,
      [todayStart],
    );
    return {
      ordersToday: Number(row?.orders_today ?? 0),
      awaitingConfirmation: Number(row?.awaiting ?? 0),
      inKitchen: Number(row?.in_kitchen ?? 0),
      outForDelivery: Number(row?.out_for_delivery ?? 0),
    };
  },

  async rangeTotals(from: Date) {
    const [row] = await select<{
      orders: number;
      completed: number;
      cancelled: number;
      revenue: string | null;
    }>(
      pool,
      `SELECT COUNT(*) AS orders,
              SUM(status = 'DELIVERED') AS completed,
              SUM(status = 'CANCELLED') AS cancelled,
              SUM(CASE WHEN status = 'DELIVERED' THEN total ELSE 0 END) AS revenue
         FROM orders WHERE placed_at >= ?`,
      [from],
    );
    return {
      orders: Number(row?.orders ?? 0),
      completed: Number(row?.completed ?? 0),
      cancelled: Number(row?.cancelled ?? 0),
      revenueMinor: row?.revenue ? toMinor(String(row.revenue)) : 0,
    };
  },

  async ordersByDay(from: Date) {
    const rows = await select<{ day: Date | string; orders: number; revenue: string | null }>(
      pool,
      `SELECT ${localDateSql('placed_at')} AS day,
              COUNT(*) AS orders,
              SUM(CASE WHEN status = 'DELIVERED' THEN total ELSE 0 END) AS revenue
         FROM orders WHERE placed_at >= ?
        GROUP BY day ORDER BY day`,
      [from],
    );
    return rows.map((row) => ({
      date:
        row.day instanceof Date ? row.day.toISOString().slice(0, 10) : String(row.day).slice(0, 10),
      orders: Number(row.orders),
      revenueMinor: row.revenue ? toMinor(String(row.revenue)) : 0,
    }));
  },

  async statusDistribution(from: Date) {
    const rows = await select<{ status: OrderStatus; count: number }>(
      pool,
      'SELECT status, COUNT(*) AS count FROM orders WHERE placed_at >= ? GROUP BY status',
      [from],
    );
    return rows.map((row) => ({ status: row.status, count: Number(row.count) }));
  },

  async popularDishes(from: Date, limit = 5) {
    const rows = await select<{ menu_item_id: number | null; name: string; quantity: number }>(
      pool,
      `SELECT oi.menu_item_id, oi.item_name AS name, SUM(oi.quantity) AS quantity
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE o.placed_at >= ? AND o.status <> 'CANCELLED'
        GROUP BY oi.menu_item_id, oi.item_name
        ORDER BY quantity DESC, name ASC
        LIMIT ?`,
      [from, limit],
    );
    return rows.map((row) => ({
      menuItemId: row.menu_item_id === null ? null : Number(row.menu_item_id),
      name: row.name,
      quantity: Number(row.quantity),
    }));
  },

  async recentActivity(limit = 8) {
    const rows = await select<{
      order_number: string;
      from_status: OrderStatus | null;
      to_status: OrderStatus;
      full_name: string | null;
      created_at: Date;
    }>(
      pool,
      `SELECT o.order_number, e.from_status, e.to_status, u.full_name, e.created_at
         FROM order_status_events e
         JOIN orders o ON o.id = e.order_id
         LEFT JOIN users u ON u.id = e.changed_by_user_id
        ORDER BY e.created_at DESC, e.id DESC
        LIMIT ?`,
      [limit],
    );
    return rows.map((row) => ({
      orderNumber: row.order_number,
      fromStatus: row.from_status,
      toStatus: row.to_status,
      actorName: row.full_name,
      createdAt: row.created_at.toISOString(),
    }));
  },
};

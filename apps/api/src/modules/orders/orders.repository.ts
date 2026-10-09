import {
  toMinor,
  type OrderDetailDto,
  type OrderItemDto,
  type OrderStatus,
  type OrderStatusEventDto,
  type OrderSummaryDto,
  type PaymentMethod,
  type PaymentStatus,
  type Role,
} from '@ember-olive/shared';
import type { PoolConnection } from 'mysql2/promise';
import { pool, run, select, selectOne, type Queryable, type SqlValue } from '../../db/pool.js';

interface SummaryRow {
  id: number;
  order_number: string;
  user_id: number;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  total: string;
  customer_name: string;
  placed_at: Date;
  updated_at: Date;
  item_count: number | string | null;
  items_preview: string | null;
}

interface DetailRow extends SummaryRow {
  customer_email: string;
  customer_phone: string;
  delivery_recipient: string;
  delivery_phone: string;
  delivery_line1: string;
  delivery_line2: string | null;
  delivery_city: string;
  delivery_state: string;
  delivery_postal_code: string;
  delivery_instructions: string | null;
  subtotal: string;
  discount_total: string;
  tax_total: string;
  delivery_fee: string;
  promo_code: string | null;
  cancel_reason: string | null;
  estimated_delivery_at: Date | null;
}

export const SUMMARY_COLUMNS = `
  o.id, o.order_number, o.user_id, o.status, o.payment_method, o.payment_status, o.total,
  o.customer_name, o.placed_at, o.updated_at,
  (SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi WHERE oi.order_id = o.id) AS item_count,
  (SELECT GROUP_CONCAT(oi.item_name ORDER BY oi.id SEPARATOR '||') FROM order_items oi WHERE oi.order_id = o.id) AS items_preview`;

export function toSummary(row: SummaryRow): OrderSummaryDto {
  return {
    orderNumber: row.order_number,
    status: row.status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    totalMinor: toMinor(row.total),
    itemCount: Number(row.item_count ?? 0),
    itemsPreview: (row.items_preview ?? '').split('||').filter(Boolean).slice(0, 3),
    customerName: row.customer_name,
    placedAt: row.placed_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export interface LockedOrder {
  id: number;
  orderNumber: string;
  userId: number;
  status: OrderStatus;
}

export const ordersRepository = {
  async findNumberByIdempotencyKey(userId: number, key: string, db: Queryable = pool) {
    const row = await selectOne<{ order_number: string }>(
      db,
      'SELECT order_number FROM orders WHERE user_id = ? AND idempotency_key = ?',
      [userId, key],
    );
    return row?.order_number ?? null;
  },

  /** Reads and row-locks an order inside a transaction (SELECT … FOR UPDATE). */
  async lockByNumber(connection: PoolConnection, orderNumber: string): Promise<LockedOrder | null> {
    const row = await selectOne<{
      id: number;
      order_number: string;
      user_id: number;
      status: OrderStatus;
    }>(
      connection,
      'SELECT id, order_number, user_id, status FROM orders WHERE order_number = ? FOR UPDATE',
      [orderNumber],
    );
    return row
      ? {
          id: Number(row.id),
          orderNumber: row.order_number,
          userId: Number(row.user_id),
          status: row.status,
        }
      : null;
  },

  async updateStatus(
    connection: PoolConnection,
    orderId: number,
    status: OrderStatus,
    extra: { paymentStatus?: PaymentStatus; cancelReason?: string | null } = {},
  ) {
    const sets = ['status = ?'];
    const params: SqlValue[] = [status];
    if (extra.paymentStatus) {
      sets.push('payment_status = ?');
      params.push(extra.paymentStatus);
    }
    if (extra.cancelReason !== undefined) {
      sets.push('cancel_reason = ?');
      params.push(extra.cancelReason);
    }
    await run(connection, `UPDATE orders SET ${sets.join(', ')} WHERE id = ?`, [
      ...params,
      orderId,
    ]);
  },

  async listForUser(userId: number, page: number, pageSize: number) {
    const [count] = await select<{ total: number }>(
      pool,
      'SELECT COUNT(*) AS total FROM orders WHERE user_id = ?',
      [userId],
    );
    const rows = await select<SummaryRow>(
      pool,
      `SELECT ${SUMMARY_COLUMNS} FROM orders o WHERE o.user_id = ? ORDER BY o.placed_at DESC LIMIT ? OFFSET ?`,
      [userId, pageSize, (page - 1) * pageSize],
    );
    return { orders: rows.map(toSummary), total: Number(count?.total ?? 0) };
  },

  /** Full order detail (without allowedTransitions, which depend on who is asking). */
  async findDetail(
    orderNumber: string,
    db: Queryable = pool,
  ): Promise<(Omit<OrderDetailDto, 'allowedTransitions'> & { id: number; userId: number }) | null> {
    const row = await selectOne<DetailRow>(
      db,
      `SELECT ${SUMMARY_COLUMNS}, o.customer_email, o.customer_phone, o.delivery_recipient, o.delivery_phone,
              o.delivery_line1, o.delivery_line2, o.delivery_city, o.delivery_state, o.delivery_postal_code,
              o.delivery_instructions, o.subtotal, o.discount_total, o.tax_total, o.delivery_fee,
              o.promo_code, o.cancel_reason, o.estimated_delivery_at
         FROM orders o WHERE o.order_number = ?`,
      [orderNumber],
    );
    if (!row) return null;
    const orderId = Number(row.id);

    const itemRows = await select<{
      id: number;
      menu_item_id: number | null;
      item_name: string;
      item_slug: string | null;
      image_url: string | null;
      base_price: string;
      unit_price: string;
      quantity: number;
      line_total: string;
      special_instructions: string | null;
    }>(
      db,
      `SELECT id, menu_item_id, item_name, item_slug, image_url, base_price, unit_price, quantity, line_total,
              special_instructions
         FROM order_items WHERE order_id = ? ORDER BY id`,
      [orderId],
    );
    const optionRows = itemRows.length
      ? await select<{
          order_item_id: number;
          option_id: number | null;
          group_name: string;
          option_name: string;
          price_delta: string;
        }>(
          db,
          `SELECT order_item_id, option_id, group_name, option_name, price_delta
             FROM order_item_options WHERE order_item_id IN (?) ORDER BY id`,
          [itemRows.map((item) => Number(item.id))],
        )
      : [];
    const items: OrderItemDto[] = itemRows.map((item) => ({
      id: Number(item.id),
      menuItemId: item.menu_item_id === null ? null : Number(item.menu_item_id),
      slug: item.item_slug,
      name: item.item_name,
      imageUrl: item.image_url,
      quantity: Number(item.quantity),
      basePriceMinor: toMinor(item.base_price),
      unitPriceMinor: toMinor(item.unit_price),
      lineTotalMinor: toMinor(item.line_total),
      specialInstructions: item.special_instructions,
      options: optionRows
        .filter((option) => Number(option.order_item_id) === Number(item.id))
        .map((option) => ({
          id: option.option_id === null ? 0 : Number(option.option_id),
          groupName: option.group_name,
          name: option.option_name,
          priceDeltaMinor: toMinor(option.price_delta),
        })),
    }));

    const eventRows = await select<{
      id: number;
      from_status: OrderStatus | null;
      to_status: OrderStatus;
      note: string | null;
      created_at: Date;
      user_id: number | null;
      full_name: string | null;
      role: Role | null;
    }>(
      db,
      `SELECT e.id, e.from_status, e.to_status, e.note, e.created_at, u.id AS user_id, u.full_name, u.role
         FROM order_status_events e LEFT JOIN users u ON u.id = e.changed_by_user_id
        WHERE e.order_id = ? ORDER BY e.created_at, e.id`,
      [orderId],
    );
    const statusHistory: OrderStatusEventDto[] = eventRows.map((event) => ({
      id: Number(event.id),
      fromStatus: event.from_status,
      toStatus: event.to_status,
      note: event.note,
      changedBy:
        event.user_id !== null && event.full_name && event.role
          ? { id: Number(event.user_id), fullName: event.full_name, role: event.role }
          : null,
      createdAt: event.created_at.toISOString(),
    }));

    return {
      ...toSummary(row),
      id: orderId,
      userId: Number(row.user_id),
      customer: {
        id: Number(row.user_id),
        fullName: row.customer_name,
        email: row.customer_email,
        phone: row.customer_phone,
      },
      delivery: {
        recipientName: row.delivery_recipient,
        phone: row.delivery_phone,
        line1: row.delivery_line1,
        line2: row.delivery_line2,
        city: row.delivery_city,
        state: row.delivery_state,
        postalCode: row.delivery_postal_code,
        instructions: row.delivery_instructions,
      },
      items,
      totals: {
        subtotalMinor: toMinor(row.subtotal),
        discountMinor: toMinor(row.discount_total),
        taxMinor: toMinor(row.tax_total),
        deliveryFeeMinor: toMinor(row.delivery_fee),
        totalMinor: toMinor(row.total),
      },
      promoCode: row.promo_code,
      cancelReason: row.cancel_reason,
      estimatedDeliveryAt: row.estimated_delivery_at
        ? row.estimated_delivery_at.toISOString()
        : null,
      statusHistory,
    };
  },
};

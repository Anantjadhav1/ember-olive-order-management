import {
  fromMinor,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from '@ember-olive/shared';
import type { PoolConnection } from 'mysql2/promise';
import { run } from '../../db/pool.js';

export interface NewOrderItemOption {
  optionId: number | null;
  groupName: string;
  optionName: string;
  priceDeltaMinor: number;
}

export interface NewOrderItem {
  menuItemId: number;
  name: string;
  slug: string;
  imageUrl: string | null;
  basePriceMinor: number;
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
  specialInstructions: string | null;
  options: NewOrderItemOption[];
}

export interface NewOrderGraph {
  orderNumber: string;
  userId: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  customer: { name: string; email: string; phone: string };
  delivery: {
    recipientName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    postalCode: string;
    instructions: string | null;
  };
  totals: {
    subtotalMinor: number;
    discountMinor: number;
    taxMinor: number;
    deliveryFeeMinor: number;
    totalMinor: number;
  };
  taxRateBps: number;
  promo: { id: number; code: string } | null;
  idempotencyKey: string;
  estimatedDeliveryAt: Date | null;
  placedAt?: Date;
  cancelReason?: string | null;
  items: NewOrderItem[];
}

/**
 * Inserts an order, its items and their option snapshots. Must run inside a transaction
 * (see withTransaction) so a failure part-way leaves no half-written order behind.
 */
export async function insertOrderGraph(
  connection: PoolConnection,
  order: NewOrderGraph,
): Promise<number> {
  const placedAt = order.placedAt ?? new Date();
  const result = await run(
    connection,
    `INSERT INTO orders (
       order_number, user_id, status, payment_method, payment_status,
       customer_name, customer_email, customer_phone,
       delivery_recipient, delivery_phone, delivery_line1, delivery_line2, delivery_city,
       delivery_state, delivery_postal_code, delivery_instructions,
       subtotal, discount_total, tax_total, delivery_fee, total, tax_rate_bps,
       promo_code_id, promo_code, idempotency_key, cancel_reason, estimated_delivery_at,
       placed_at, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      order.orderNumber,
      order.userId,
      order.status,
      order.paymentMethod,
      order.paymentStatus,
      order.customer.name,
      order.customer.email,
      order.customer.phone,
      order.delivery.recipientName,
      order.delivery.phone,
      order.delivery.line1,
      order.delivery.line2,
      order.delivery.city,
      order.delivery.state,
      order.delivery.postalCode,
      order.delivery.instructions,
      fromMinor(order.totals.subtotalMinor),
      fromMinor(order.totals.discountMinor),
      fromMinor(order.totals.taxMinor),
      fromMinor(order.totals.deliveryFeeMinor),
      fromMinor(order.totals.totalMinor),
      order.taxRateBps,
      order.promo?.id ?? null,
      order.promo?.code ?? null,
      order.idempotencyKey,
      order.cancelReason ?? null,
      order.estimatedDeliveryAt,
      placedAt,
      placedAt,
    ],
  );
  const orderId = result.insertId;

  for (const item of order.items) {
    const itemResult = await run(
      connection,
      `INSERT INTO order_items (
         order_id, menu_item_id, item_name, item_slug, image_url, base_price, unit_price,
         quantity, line_total, special_instructions
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderId,
        item.menuItemId,
        item.name,
        item.slug,
        item.imageUrl,
        fromMinor(item.basePriceMinor),
        fromMinor(item.unitPriceMinor),
        item.quantity,
        fromMinor(item.lineTotalMinor),
        item.specialInstructions,
      ],
    );
    if (item.options.length) {
      await run(
        connection,
        'INSERT INTO order_item_options (order_item_id, option_id, group_name, option_name, price_delta) VALUES ?',
        [
          item.options.map((option) => [
            itemResult.insertId,
            option.optionId,
            option.groupName,
            option.optionName,
            fromMinor(option.priceDeltaMinor),
          ]),
        ],
      );
    }
  }
  return orderId;
}

export async function insertStatusEvent(
  connection: PoolConnection,
  event: {
    orderId: number;
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    changedByUserId: number | null;
    note?: string | null;
    createdAt?: Date;
  },
) {
  await run(
    connection,
    `INSERT INTO order_status_events (order_id, from_status, to_status, changed_by_user_id, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      event.orderId,
      event.fromStatus,
      event.toStatus,
      event.changedByUserId,
      event.note ?? null,
      event.createdAt ?? new Date(),
    ],
  );
}

export async function insertNotification(
  connection: PoolConnection,
  notification: {
    userId: number;
    orderId: number | null;
    type: string;
    title: string;
    body: string;
    createdAt?: Date;
    readAt?: Date | null;
  },
) {
  const result = await run(
    connection,
    `INSERT INTO notifications (user_id, order_id, type, title, body, created_at, read_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      notification.userId,
      notification.orderId,
      notification.type,
      notification.title,
      notification.body,
      notification.createdAt ?? new Date(),
      notification.readAt ?? null,
    ],
  );
  return result.insertId;
}

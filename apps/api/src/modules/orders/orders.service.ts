import {
  allowedTransitions,
  ORDER_STATUS_META,
  type OrderDetailDto,
  type OrderStatus,
  type PlaceOrderData,
  type ValidationIssue,
} from '@ember-olive/shared';
import { config } from '../../config/env.js';
import { withTransaction } from '../../db/pool.js';
import { conflict, HttpError, notFound, validationError } from '../../lib/http-error.js';
import { domainEvents } from '../../realtime/events.js';
import { priceCart } from '../cart/pricing.service.js';
import { addressesRepository } from '../users/addresses.repository.js';
import type { UserRecord } from '../users/users.repository.js';
import { MAX_ADDRESSES } from '../users/users.service.js';
import { generateOrderNumber } from './order-number.js';
import { ordersRepository } from './orders.repository.js';
import { insertNotification, insertOrderGraph, insertStatusEvent } from './orders.write.js';

type Actor = Pick<UserRecord, 'id' | 'role'>;

function isDuplicate(error: unknown, index: string) {
  const { code, message } = error as { code?: string; message?: string };
  return code === 'ER_DUP_ENTRY' && Boolean(message?.includes(index));
}

function withTransitions(
  detail: NonNullable<Awaited<ReturnType<typeof ordersRepository.findDetail>>>,
  actor: Actor,
): OrderDetailDto {
  const { id: _id, userId, ...dto } = detail;
  return {
    ...dto,
    allowedTransitions: allowedTransitions(dto.status, {
      role: actor.role,
      isOwner: userId === actor.id,
    }),
  };
}

function transitionError(from: OrderStatus, to: OrderStatus, actor: Actor) {
  if (to === 'CANCELLED' && actor.role === 'CUSTOMER') {
    return conflict(
      'INVALID_TRANSITION',
      'The kitchen has already accepted this order, so it can no longer be cancelled online. Please call the restaurant.',
    );
  }
  return conflict(
    'INVALID_TRANSITION',
    `An order that is ${ORDER_STATUS_META[from].label.toLowerCase()} cannot be moved to ${ORDER_STATUS_META[
      to
    ].label.toLowerCase()}.`,
  );
}

export const ordersService = {
  /**
   * Places an order. Everything happens in ONE transaction: prices are recalculated from
   * the database (client prices are never used), the order, its lines and options, the
   * first status event, promo usage and an optional saved address are written together.
   * The idempotency key makes retries and double-clicks return the same order.
   */
  async place(
    user: UserRecord,
    input: PlaceOrderData,
  ): Promise<{ order: OrderDetailDto; created: boolean }> {
    const existing = await ordersRepository.findNumberByIdempotencyKey(
      user.id,
      input.idempotencyKey,
    );
    if (existing) return { order: await this.getForActor(user, existing), created: false };

    let orderNumber: string;
    let orderId: number;
    try {
      ({ orderNumber, orderId } = await withTransaction(async (connection) => {
        const priced = await priceCart(input, connection, { lockPromo: true });
        if (priced.issues.length) {
          const details: ValidationIssue[] = priced.issues.map((issue) => ({
            path: `items.${issue.lineIndex}`,
            message: issue.message,
          }));
          throw new HttpError(
            409,
            'CART_CHANGED',
            'Some dishes in your cart have changed. Please review your cart and try again.',
            details,
          );
        }
        if (!priced.totals.meetsMinimum) {
          throw new HttpError(
            422,
            'MIN_ORDER_NOT_MET',
            'Your order is below the minimum order value.',
          );
        }
        if (input.promoCode && priced.promoError) {
          throw validationError(
            [{ path: 'promoCode', message: priced.promoError }],
            priced.promoError,
          );
        }

        let delivery: {
          recipientName: string;
          phone: string;
          line1: string;
          line2: string | null;
          city: string;
          state: string;
          postalCode: string;
        };
        if (input.delivery.mode === 'saved') {
          const address = await addressesRepository.findOwned(
            user.id,
            input.delivery.addressId,
            connection,
          );
          if (!address) {
            throw validationError([
              { path: 'delivery.addressId', message: 'Choose one of your saved addresses' },
            ]);
          }
          delivery = address;
        } else {
          const address = input.delivery.address;
          delivery = { ...address, line2: address.line2 ?? null };
          if (input.delivery.saveAddress) {
            const count = await addressesRepository.countForUser(user.id, connection);
            if (count < MAX_ADDRESSES) {
              const id = await addressesRepository.insert(connection, user.id, {
                ...address,
                isDefault: count === 0 || address.isDefault,
              });
              if (count === 0 || address.isDefault)
                await addressesRepository.clearDefault(connection, user.id, id);
            }
          }
        }

        const placedAt = new Date();
        const etaMinutes = Math.max(
          config.pricing.estimatedDeliveryMinutes,
          priced.maxPrepMinutes + 20,
        );
        for (let attempt = 0; ; attempt += 1) {
          const candidate = generateOrderNumber();
          try {
            const id = await insertOrderGraph(connection, {
              orderNumber: candidate,
              userId: user.id,
              status: 'PLACED',
              paymentMethod: input.paymentMethod,
              paymentStatus: 'UNPAID',
              customer: {
                name: input.contact.fullName,
                email: user.email,
                phone: input.contact.phone,
              },
              delivery: { ...delivery, instructions: input.deliveryInstructions ?? null },
              totals: priced.totals,
              taxRateBps: config.pricing.taxRateBps,
              promo: priced.promo ? { id: priced.promo.id, code: priced.promo.code } : null,
              idempotencyKey: input.idempotencyKey,
              estimatedDeliveryAt: new Date(placedAt.getTime() + etaMinutes * 60_000),
              placedAt,
              items: priced.lines.map((line) => ({
                menuItemId: line.menuItemId,
                name: line.name,
                slug: line.slug ?? '',
                imageUrl: line.imageUrl,
                basePriceMinor: line.basePriceMinor,
                unitPriceMinor: line.unitPriceMinor,
                quantity: line.quantity,
                lineTotalMinor: line.lineTotalMinor,
                specialInstructions: line.specialInstructions,
                options: line.options.map((option) => ({
                  optionId: option.id,
                  groupName: option.groupName,
                  optionName: option.name,
                  priceDeltaMinor: option.priceDeltaMinor,
                })),
              })),
            });
            await insertStatusEvent(connection, {
              orderId: id,
              fromStatus: null,
              toStatus: 'PLACED',
              changedByUserId: user.id,
              createdAt: placedAt,
            });
            if (priced.promo) {
              await connection.query(
                'UPDATE promo_codes SET times_used = times_used + 1 WHERE id = ?',
                [priced.promo.id],
              );
            }
            await insertNotification(connection, {
              userId: user.id,
              orderId: id,
              type: 'ORDER_STATUS',
              title: ORDER_STATUS_META.PLACED.customerTitle,
              body: `We have your order ${candidate}. ${ORDER_STATUS_META.PLACED.customerDescription}`,
              createdAt: placedAt,
            });
            return { orderNumber: candidate, orderId: id };
          } catch (error) {
            // A random order number collided: try another (the transaction is still usable).
            if (isDuplicate(error, 'uq_orders_number') && attempt < 5) continue;
            throw error;
          }
        }
      }));
    } catch (error) {
      // Two simultaneous submissions with the same key: the unique index lets one win.
      if (isDuplicate(error, 'uq_orders_idempotency')) {
        const winner = await ordersRepository.findNumberByIdempotencyKey(
          user.id,
          input.idempotencyKey,
        );
        if (winner) return { order: await this.getForActor(user, winner), created: false };
      }
      throw error;
    }

    const order = await this.getForActor(user, orderNumber);
    domainEvents.emit('order:created', {
      orderId,
      orderNumber,
      userId: user.id,
      status: 'PLACED',
      previousStatus: null,
      updatedAt: order.updatedAt,
    });
    domainEvents.emit('notification:created', { userId: user.id });
    return { order, created: true };
  },

  async listMine(userId: number, page: number, pageSize: number) {
    const { orders, total } = await ordersRepository.listForUser(userId, page, pageSize);
    return {
      data: orders,
      meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    };
  },

  /**
   * Customers can only see their own orders; staff and admins can see any. Someone else's
   * order returns 404 (not 403) so order numbers cannot be probed for existence.
   */
  async getForActor(actor: Actor, orderNumber: string): Promise<OrderDetailDto> {
    const detail = await ordersRepository.findDetail(orderNumber);
    if (!detail || (actor.role === 'CUSTOMER' && detail.userId !== actor.id)) {
      throw notFound('We could not find that order.');
    }
    return withTransitions(detail, actor);
  },

  /**
   * The single place where an order changes status. The row is locked (SELECT … FOR
   * UPDATE) so two people acting at once cannot both move it; the transition rules are
   * the shared ones from @ember-olive/shared; the change and its history event are
   * written together; the customer is notified when someone else made the change.
   */
  async transition(actor: Actor, orderNumber: string, to: OrderStatus, note?: string) {
    if (to === 'CANCELLED' && !note) {
      throw validationError([
        { path: 'note', message: 'Give a short reason for the cancellation' },
      ]);
    }
    const change = await withTransaction(async (connection) => {
      const order = await ordersRepository.lockByNumber(connection, orderNumber);
      const isOwner = order?.userId === actor.id;
      if (!order || (actor.role === 'CUSTOMER' && !isOwner))
        throw notFound('We could not find that order.');
      if (!allowedTransitions(order.status, { role: actor.role, isOwner }).includes(to)) {
        throw transitionError(order.status, to, actor);
      }
      await ordersRepository.updateStatus(connection, order.id, to, {
        paymentStatus: to === 'DELIVERED' ? 'PAID' : to === 'CANCELLED' ? 'VOID' : undefined,
        cancelReason: to === 'CANCELLED' ? (note ?? null) : undefined,
      });
      await insertStatusEvent(connection, {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: to,
        changedByUserId: actor.id,
        note: note ?? null,
      });
      const notifyCustomer = order.userId !== actor.id;
      if (notifyCustomer) {
        const meta = ORDER_STATUS_META[to];
        await insertNotification(connection, {
          userId: order.userId,
          orderId: order.id,
          type: 'ORDER_STATUS',
          title: meta.customerTitle,
          body:
            to === 'CANCELLED' && note
              ? `Order ${order.orderNumber} was cancelled: ${note}`
              : `${meta.customerDescription} (Order ${order.orderNumber})`,
        });
      }
      return { order, notifyCustomer };
    });

    const detail = await this.getForActor(actor, orderNumber);
    domainEvents.emit('order:updated', {
      orderId: change.order.id,
      orderNumber,
      userId: change.order.userId,
      status: to,
      previousStatus: change.order.status,
      updatedAt: detail.updatedAt,
    });
    if (change.notifyCustomer)
      domainEvents.emit('notification:created', { userId: change.order.userId });
    return detail;
  },
};

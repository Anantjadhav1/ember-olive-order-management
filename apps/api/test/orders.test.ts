import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool, select } from '../src/db/pool.js';
import { ordersService } from '../src/modules/orders/orders.service.js';
import { app, DEMO, resetDatabase, signIn, type Agent } from './helpers.js';

interface Dish {
  id: number;
  optionGroups: Array<{ name: string; options: Array<{ id: number; name: string }> }>;
}

let customer: Agent;
let csrf = '';
let margherita: Dish;
let size12 = 0;
let extraBurrata = 0;
let lambRibs: Dish;

const address = {
  label: 'Home',
  recipientName: 'Asha Rao',
  phone: '+91 90000 00003',
  line1: 'Flat 402, Banyan Residency',
  city: 'Pune',
  state: 'Maharashtra',
  postalCode: '411001',
};

function orderPayload(overrides: Record<string, unknown> = {}) {
  return {
    // unitPriceMinor/totalMinor are deliberately bogus: the server must ignore them.
    items: [{ menuItemId: margherita.id, quantity: 2, optionIds: [size12], unitPriceMinor: 1 }],
    totalMinor: 1,
    contact: { fullName: 'Asha Rao', phone: '+91 90000 00003' },
    delivery: { mode: 'new', address, saveAddress: false },
    deliveryInstructions: 'Ring twice',
    paymentMethod: 'CASH_ON_DELIVERY',
    idempotencyKey: crypto.randomUUID(),
    ...overrides,
  };
}

const countOrders = async () =>
  Number((await select<{ n: number }>(pool, 'SELECT COUNT(*) AS n FROM orders'))[0]?.n);

beforeAll(async () => {
  await resetDatabase();
  ({ agent: customer, csrfToken: csrf } = await signIn(DEMO.customer));
  margherita = (await request(app).get('/api/v1/menu/margherita-dop')).body.data;
  size12 = margherita.optionGroups[0]!.options.find((option) => option.name.startsWith('12'))!.id;
  extraBurrata = margherita.optionGroups[1]!.options.find(
    (option) => option.name === 'Extra burrata',
  )!.id;
  lambRibs = (await request(app).get('/api/v1/menu/smoked-lamb-ribs')).body.data;
});
afterAll(() => pool.end());

describe('cart quote', () => {
  it('prices from the database and ignores client prices', async () => {
    const response = await request(app)
      .post('/api/v1/cart/quote')
      .send({
        items: [{ menuItemId: margherita.id, quantity: 2, optionIds: [size12], unitPriceMinor: 1 }],
      });
    expect(response.status).toBe(200);
    const quote = response.body.data;
    expect(quote.lines[0]).toMatchObject({ unitPriceMinor: 66_900, lineTotalMinor: 133_800 });
    expect(quote.totals).toMatchObject({
      subtotalMinor: 133_800,
      taxMinor: 6_690,
      deliveryFeeMinor: 0,
      totalMinor: 140_490,
    });
    expect(quote.canCheckout).toBe(true);
  });

  it('applies a valid promo code', async () => {
    const response = await request(app)
      .post('/api/v1/cart/quote')
      .send({
        items: [{ menuItemId: margherita.id, quantity: 2, optionIds: [size12] }],
        promoCode: 'welcome10',
      });
    expect(response.body.data.promo).toMatchObject({ code: 'WELCOME10', discountMinor: 13_380 });
    expect(response.body.data.totals.totalMinor).toBe(126_441);
  });

  it('explains expired and unknown promo codes without applying them', async () => {
    const expired = await request(app)
      .post('/api/v1/cart/quote')
      .send({
        items: [{ menuItemId: margherita.id, quantity: 2, optionIds: [size12] }],
        promoCode: 'FIREFRIDAY',
      });
    expect(expired.body.data.promoError).toMatch(/expired/);
    expect(expired.body.data.totals.discountMinor).toBe(0);
    const unknown = await request(app)
      .post('/api/v1/cart/quote')
      .send({
        items: [{ menuItemId: margherita.id, quantity: 1, optionIds: [size12] }],
        promoCode: 'NOPE',
      });
    expect(unknown.body.data.promoError).toMatch(/not a valid/);
  });

  it('flags sold-out dishes, bad options and missing required choices', async () => {
    const response = await request(app)
      .post('/api/v1/cart/quote')
      .send({
        items: [
          {
            menuItemId: lambRibs.id,
            quantity: 1,
            optionIds: [lambRibs.optionGroups[0]!.options[0]!.id],
          },
          { menuItemId: margherita.id, quantity: 1, optionIds: [999_999] },
          { menuItemId: margherita.id, quantity: 1, optionIds: [extraBurrata] },
        ],
      });
    const codes = response.body.data.issues.map((issue: { code: string }) => issue.code);
    expect(codes).toEqual(
      expect.arrayContaining(['ITEM_UNAVAILABLE', 'OPTION_INVALID', 'OPTION_REQUIRED']),
    );
    expect(response.body.data.totals.subtotalMinor).toBe(0);
    expect(response.body.data.canCheckout).toBe(false);
  });

  it('reports when the minimum order is not met', async () => {
    const mojito = (await request(app).get('/api/v1/menu/garden-mint-mojito')).body.data;
    const regular = mojito.optionGroups[0].options[0].id;
    const response = await request(app)
      .post('/api/v1/cart/quote')
      .send({ items: [{ menuItemId: mojito.id, quantity: 1, optionIds: [regular] }] });
    expect(response.body.data.totals.amountToMinimumMinor).toBe(8_000);
    expect(response.body.data.totals.meetsMinimum).toBe(false);
    expect(response.body.data.canCheckout).toBe(false);
  });
});

describe('placing orders', () => {
  let orderNumber = '';

  it('requires a signed-in customer', async () => {
    const response = await request(app).post('/api/v1/orders').send(orderPayload());
    expect(response.status).toBe(401);
  });

  it('creates the order, its lines, options, history and notification in one go', async () => {
    const before = await countOrders();
    const response = await customer
      .post('/api/v1/orders')
      .set('X-CSRF-Token', csrf)
      .send(
        orderPayload({
          items: [{ menuItemId: margherita.id, quantity: 2, optionIds: [size12, extraBurrata] }],
          promoCode: 'WELCOME10',
        }),
      );
    expect(response.status).toBe(201);
    const order = response.body.data;
    orderNumber = order.orderNumber;
    expect(orderNumber).toMatch(/^EO-[0-9A-Z]{6}$/);
    expect(order.status).toBe('PLACED');
    expect(order.items[0]).toMatchObject({
      unitPriceMinor: 78_900,
      quantity: 2,
      lineTotalMinor: 157_800,
    });
    expect(order.items[0].options.map((option: { name: string }) => option.name)).toEqual([
      '12" Classic',
      'Extra burrata',
    ]);
    // 157 800 subtotal, 10 % capped at 15 000, 5 % GST on 142 800, free delivery.
    expect(order.totals).toEqual({
      subtotalMinor: 157_800,
      discountMinor: 15_000,
      taxMinor: 7_140,
      deliveryFeeMinor: 0,
      totalMinor: 149_940,
    });
    expect(order.statusHistory.map((event: { toStatus: string }) => event.toStatus)).toEqual([
      'PLACED',
    ]);
    expect(order.allowedTransitions).toEqual(['CANCELLED']);
    expect(await countOrders()).toBe(before + 1);

    const [promo] = await select<{ times_used: number }>(
      pool,
      "SELECT times_used FROM promo_codes WHERE code = 'WELCOME10'",
    );
    expect(Number(promo?.times_used)).toBe(1);
    const notifications = (await customer.get('/api/v1/notifications')).body.data;
    expect(notifications.items[0].orderNumber).toBe(orderNumber);
  });

  it('is idempotent: retrying with the same key returns the same order', async () => {
    const payload = orderPayload();
    const first = await customer.post('/api/v1/orders').set('X-CSRF-Token', csrf).send(payload);
    const second = await customer.post('/api/v1/orders').set('X-CSRF-Token', csrf).send(payload);
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.data.orderNumber).toBe(first.body.data.orderNumber);
  });

  it('rejects carts that changed and writes nothing', async () => {
    const before = await countOrders();
    const response = await customer
      .post('/api/v1/orders')
      .set('X-CSRF-Token', csrf)
      .send(
        orderPayload({
          items: [
            { menuItemId: margherita.id, quantity: 2, optionIds: [size12] },
            {
              menuItemId: lambRibs.id,
              quantity: 1,
              optionIds: [lambRibs.optionGroups[0]!.options[0]!.id],
            },
          ],
        }),
      );
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CART_CHANGED');
    expect(response.body.error.details[0].path).toBe('items.1');
    expect(await countOrders()).toBe(before);
  });

  it('rejects invalid promo codes, small orders and foreign addresses', async () => {
    const promo = await customer
      .post('/api/v1/orders')
      .set('X-CSRF-Token', csrf)
      .send(orderPayload({ promoCode: 'FIREFRIDAY' }));
    expect(promo.status).toBe(422);

    const mojito = (await request(app).get('/api/v1/menu/garden-mint-mojito')).body.data;
    const small = await customer
      .post('/api/v1/orders')
      .set('X-CSRF-Token', csrf)
      .send(
        orderPayload({
          items: [
            {
              menuItemId: mojito.id,
              quantity: 1,
              optionIds: [mojito.optionGroups[0].options[0].id],
            },
          ],
        }),
      );
    expect(small.status).toBe(422);
    expect(small.body.error.code).toBe('MIN_ORDER_NOT_MET');

    const other = await signIn(DEMO.otherCustomer);
    const [othersAddress] = (await other.agent.get('/api/v1/users/me/addresses')).body.data;
    const foreign = await customer
      .post('/api/v1/orders')
      .set('X-CSRF-Token', csrf)
      .send(orderPayload({ delivery: { mode: 'saved', addressId: othersAddress.id } }));
    expect(foreign.status).toBe(422);
  });

  it('lists the customer’s orders and hides them from other customers', async () => {
    const mine = (await customer.get('/api/v1/orders')).body;
    expect(
      mine.data.some((order: { orderNumber: string }) => order.orderNumber === orderNumber),
    ).toBe(true);
    expect(mine.meta.total).toBeGreaterThan(0);

    const other = await signIn(DEMO.otherCustomer);
    expect((await other.agent.get(`/api/v1/orders/${orderNumber}`)).status).toBe(404);

    const staff = await signIn(DEMO.staff);
    const asStaff = await staff.agent.get(`/api/v1/orders/${orderNumber}`);
    expect(asStaff.status).toBe(200);
    expect(asStaff.body.data.allowedTransitions).toEqual(['CONFIRMED', 'CANCELLED']);
  });

  it('lets the customer cancel while the order is still PLACED', async () => {
    const response = await customer
      .post(`/api/v1/orders/${orderNumber}/cancel`)
      .set('X-CSRF-Token', csrf)
      .send({ reason: 'Ordered by mistake' });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      status: 'CANCELLED',
      paymentStatus: 'VOID',
      cancelReason: 'Ordered by mistake',
    });
    expect(response.body.data.statusHistory.at(-1)).toMatchObject({
      fromStatus: 'PLACED',
      toStatus: 'CANCELLED',
    });

    const again = await customer
      .post(`/api/v1/orders/${orderNumber}/cancel`)
      .set('X-CSRF-Token', csrf)
      .send({ reason: 'Again' });
    expect(again.status).toBe(409);
  });

  it('does not let customers cancel once the kitchen has confirmed', async () => {
    const placed = await customer
      .post('/api/v1/orders')
      .set('X-CSRF-Token', csrf)
      .send(orderPayload());
    const number = placed.body.data.orderNumber as string;
    const [staffRow] = await select<{ id: number }>(
      pool,
      "SELECT id FROM users WHERE email = 'staff@ember-olive.test'",
    );
    await ordersService.transition(
      { id: Number(staffRow!.id), role: 'STAFF' },
      number,
      'CONFIRMED',
    );

    const response = await customer
      .post(`/api/v1/orders/${number}/cancel`)
      .set('X-CSRF-Token', csrf)
      .send({ reason: 'Changed my mind' });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('INVALID_TRANSITION');

    const detail = (await customer.get(`/api/v1/orders/${number}`)).body.data;
    expect(detail.status).toBe('CONFIRMED');
    const notifications = (await customer.get('/api/v1/notifications')).body.data;
    expect(notifications.items[0].title).toBe('Order confirmed');
    expect(notifications.unreadCount).toBeGreaterThan(0);
  });
});

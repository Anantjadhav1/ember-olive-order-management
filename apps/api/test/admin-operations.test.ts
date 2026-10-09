import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { toMinor } from '@ember-olive/shared';
import { pool, select } from '../src/db/pool.js';
import { app, DEMO, resetDatabase, signIn, type Agent } from './helpers.js';

let staff: { agent: Agent; csrfToken: string };
let admin: { agent: Agent; csrfToken: string };
let customer: { agent: Agent; csrfToken: string };

async function placeOrder() {
  const dish = (await request(app).get('/api/v1/menu/lamb-ragu-pappardelle')).body.data;
  const response = await customer.agent
    .post('/api/v1/orders')
    .set('X-CSRF-Token', customer.csrfToken)
    .send({
      items: [
        { menuItemId: dish.id, quantity: 1, optionIds: [dish.optionGroups[0].options[0].id] },
      ],
      contact: { fullName: 'Asha Rao', phone: '+91 90000 00003' },
      delivery: {
        mode: 'new',
        saveAddress: false,
        address: {
          label: 'Home',
          recipientName: 'Asha Rao',
          phone: '+91 90000 00003',
          line1: 'Flat 402, Banyan Residency',
          city: 'Pune',
          state: 'Maharashtra',
          postalCode: '411001',
        },
      },
      paymentMethod: 'CASH_ON_DELIVERY',
      idempotencyKey: crypto.randomUUID(),
    });
  expect(response.status).toBe(201);
  return response.body.data.orderNumber as string;
}

const setStatus = (
  who: { agent: Agent; csrfToken: string },
  orderNumber: string,
  status: string,
  note?: string,
) =>
  who.agent
    .patch(`/api/v1/admin/orders/${orderNumber}/status`)
    .set('X-CSRF-Token', who.csrfToken)
    .send({ status, note });

beforeAll(async () => {
  await resetDatabase({ orders: true });
  [staff, admin, customer] = await Promise.all([
    signIn(DEMO.staff),
    signIn(DEMO.admin),
    signIn(DEMO.customer),
  ]);
});
afterAll(() => pool.end());

describe('order queue', () => {
  it('filters by status, searches by order number and paginates', async () => {
    const active = (await staff.agent.get('/api/v1/admin/orders?status=ACTIVE&pageSize=50')).body;
    expect(active.data.length).toBeGreaterThan(0);
    expect(
      active.data.every(
        (order: { status: string }) => !['DELIVERED', 'CANCELLED'].includes(order.status),
      ),
    ).toBe(true);

    const target = active.data[0].orderNumber as string;
    const search = (await staff.agent.get(`/api/v1/admin/orders?search=${target.slice(3)}`)).body;
    expect(search.data.map((order: { orderNumber: string }) => order.orderNumber)).toContain(
      target,
    );

    const delivered = (await staff.agent.get('/api/v1/admin/orders?status=DELIVERED&pageSize=5'))
      .body;
    expect(delivered.data).toHaveLength(5);
    expect(delivered.meta.totalPages).toBeGreaterThan(1);
  });

  it('filters by restaurant-local date range', async () => {
    const future = (await staff.agent.get('/api/v1/admin/orders?from=2099-01-01')).body;
    expect(future.meta.total).toBe(0);
    const invalid = await staff.agent.get('/api/v1/admin/orders?from=2026-10-09&to=2026-10-01');
    expect(invalid.status).toBe(422);
  });

  it('serves the kitchen board with items and options', async () => {
    const board = (await staff.agent.get('/api/v1/admin/orders/board')).body.data;
    expect(board.length).toBeGreaterThan(0);
    expect(board[0]).toMatchObject({ orderNumber: expect.any(String), items: expect.any(Array) });
    expect(board.every((order: { status: string }) => order.status !== 'DELIVERED')).toBe(true);
  });

  it('keeps the queue away from customers', async () => {
    expect((await customer.agent.get('/api/v1/admin/orders')).status).toBe(403);
    expect((await request(app).get('/api/v1/admin/orders/board')).status).toBe(401);
  });
});

describe('status workflow', () => {
  it('moves an order through every stage and records each change', async () => {
    const orderNumber = await placeOrder();
    for (const status of ['CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
      const response = await setStatus(staff, orderNumber, status);
      expect(response.status).toBe(200);
      expect(response.body.data.status).toBe(status);
    }
    const detail = (await customer.agent.get(`/api/v1/orders/${orderNumber}`)).body.data;
    expect(detail.paymentStatus).toBe('PAID');
    expect(detail.statusHistory.map((event: { toStatus: string }) => event.toStatus)).toEqual([
      'PLACED',
      'CONFIRMED',
      'PREPARING',
      'READY',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
    ]);
    expect(detail.statusHistory[1].changedBy).toMatchObject({ role: 'STAFF' });
    const notifications = (await customer.agent.get('/api/v1/notifications?limit=50')).body.data
      .items;
    expect(
      notifications.filter((item: { orderNumber: string }) => item.orderNumber === orderNumber)
        .length,
    ).toBe(6);
  });

  it('rejects skipped steps and moves out of terminal states', async () => {
    const orderNumber = await placeOrder();
    const skip = await setStatus(staff, orderNumber, 'READY');
    expect(skip.status).toBe(409);
    expect(skip.body.error.code).toBe('INVALID_TRANSITION');
  });

  it('applies role-specific cancellation rules', async () => {
    const orderNumber = await placeOrder();
    await setStatus(staff, orderNumber, 'CONFIRMED');
    await setStatus(staff, orderNumber, 'PREPARING');
    const staffCancel = await setStatus(staff, orderNumber, 'CANCELLED', 'Out of lamb');
    expect(staffCancel.status).toBe(409);
    const missingNote = await setStatus(admin, orderNumber, 'CANCELLED');
    expect(missingNote.status).toBe(422);
    const adminCancel = await setStatus(admin, orderNumber, 'CANCELLED', 'Out of lamb');
    expect(adminCancel.status).toBe(200);
    expect(adminCancel.body.data).toMatchObject({
      status: 'CANCELLED',
      paymentStatus: 'VOID',
      cancelReason: 'Out of lamb',
    });
    expect((await setStatus(admin, orderNumber, 'DELIVERED')).status).toBe(409);
  });

  it('never lets customers drive the kitchen workflow', async () => {
    const orderNumber = await placeOrder();
    const response = await setStatus(customer, orderNumber, 'CONFIRMED');
    expect(response.status).toBe(403);
  });
});

describe('dashboard analytics', () => {
  it('computes figures from the database and hides revenue from staff', async () => {
    const adminView = (await admin.agent.get('/api/v1/admin/dashboard?range=30d')).body.data;
    const staffView = (await staff.agent.get('/api/v1/admin/dashboard?range=30d')).body.data;

    const [row] = await select<{ revenue: string; delivered: number }>(
      pool,
      `SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS delivered
         FROM orders WHERE status = 'DELIVERED' AND placed_at >= ?`,
      [new Date(Date.parse(adminView.ordersByDay[0].date + 'T00:00:00Z') - 330 * 60_000)],
    );
    expect(adminView.kpis.revenueInRangeMinor).toBe(toMinor(String(row!.revenue)));
    expect(adminView.kpis.completedInRange).toBe(Number(row!.delivered));
    expect(adminView.kpis.averageOrderValueMinor).toBeGreaterThan(0);
    expect(adminView.ordersByDay).toHaveLength(30);
    expect(adminView.popularDishes.length).toBeGreaterThan(0);
    const quantities = adminView.popularDishes.map((dish: { quantity: number }) => dish.quantity);
    expect(quantities).toEqual([...quantities].sort((a: number, b: number) => b - a));

    expect(staffView.kpis.revenueInRangeMinor).toBeNull();
    expect(staffView.kpis.averageOrderValueMinor).toBeNull();
    expect(
      staffView.ordersByDay.every(
        (day: { revenueMinor: number | null }) => day.revenueMinor === null,
      ),
    ).toBe(true);
    expect(staffView.kpis.ordersInRange).toBe(adminView.kpis.ordersInRange);
  });

  it('supports the today range', async () => {
    const today = (await staff.agent.get('/api/v1/admin/dashboard?range=today')).body.data;
    expect(today.ordersByDay).toHaveLength(1);
    expect(today.kpis.ordersToday).toBeGreaterThan(0);
  });
});

describe('team management', () => {
  it('is restricted to administrators', async () => {
    expect((await staff.agent.get('/api/v1/admin/users')).status).toBe(403);
    const list = (await admin.agent.get('/api/v1/admin/users?role=STAFF')).body;
    expect(list.data.every((user: { role: string }) => user.role === 'STAFF')).toBe(true);
  });

  it('promotes a customer and revokes their current sessions', async () => {
    const kavya = await signIn({ email: 'kavya@ember-olive.test', password: 'EmberGuest#2026' });
    const [{ id }] = (await admin.agent.get('/api/v1/admin/users?search=kavya')).body.data;
    const response = await admin.agent
      .patch(`/api/v1/admin/users/${id}`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ role: 'STAFF' });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ email: 'kavya@ember-olive.test', role: 'STAFF' });
    expect((await kavya.agent.get('/api/v1/auth/session')).body.data.user).toBeNull();
  });

  it('blocks deactivated accounts and prevents self-demotion', async () => {
    const [{ id }] = (await admin.agent.get('/api/v1/admin/users?search=tara')).body.data;
    await admin.agent
      .patch(`/api/v1/admin/users/${id}`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ isActive: false });
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'tara@ember-olive.test', password: 'EmberGuest#2026' });
    expect(login.status).toBe(403);
    expect(login.body.error.code).toBe('ACCOUNT_DISABLED');

    const me = (await admin.agent.get('/api/v1/auth/session')).body.data.user;
    const self = await admin.agent
      .patch(`/api/v1/admin/users/${me.id}`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ role: 'CUSTOMER' });
    expect(self.status).toBe(409);
  });
});

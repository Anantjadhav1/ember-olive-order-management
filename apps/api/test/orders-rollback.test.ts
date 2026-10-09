import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { pool, select } from '../src/db/pool.js';
import { insertStatusEvent } from '../src/modules/orders/orders.write.js';
import type * as OrdersWrite from '../src/modules/orders/orders.write.js';
import { app, DEMO, resetDatabase, signIn } from './helpers.js';

// Wrap the real implementation so a single call can be made to fail on demand.
vi.mock('../src/modules/orders/orders.write.js', async (importOriginal) => {
  const actual = await importOriginal<typeof OrdersWrite>();
  return { ...actual, insertStatusEvent: vi.fn(actual.insertStatusEvent) };
});

beforeAll(() => resetDatabase());
afterAll(() => pool.end());

describe('order placement is atomic', () => {
  it('rolls back the order, its items and promo usage when a later write fails', async () => {
    const { agent, csrfToken } = await signIn(DEMO.customer);
    const dish = (await request(app).get('/api/v1/menu/lamb-ragu-pappardelle')).body.data;
    const regular = dish.optionGroups[0].options[0].id;
    const count = async (table: string) =>
      Number((await select<{ n: number }>(pool, `SELECT COUNT(*) AS n FROM ${table}`))[0]?.n);
    const before = { orders: await count('orders'), items: await count('order_items') };

    vi.mocked(insertStatusEvent).mockRejectedValueOnce(new Error('Simulated database failure'));
    const response = await agent
      .post('/api/v1/orders')
      .set('X-CSRF-Token', csrfToken)
      .send({
        items: [{ menuItemId: dish.id, quantity: 2, optionIds: [regular] }],
        promoCode: 'WELCOME10',
        contact: { fullName: 'Asha Rao', phone: '+91 90000 00003' },
        delivery: {
          mode: 'new',
          saveAddress: true,
          address: {
            label: 'Office',
            recipientName: 'Asha Rao',
            phone: '+91 90000 00003',
            line1: 'Tech Park, Phase 1',
            city: 'Pune',
            state: 'Maharashtra',
            postalCode: '411057',
          },
        },
        paymentMethod: 'CARD_ON_DELIVERY',
        idempotencyKey: crypto.randomUUID(),
      });

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(response.body)).not.toContain('Simulated');
    expect(await count('orders')).toBe(before.orders);
    expect(await count('order_items')).toBe(before.items);
    const [promo] = await select<{ times_used: number }>(
      pool,
      "SELECT times_used FROM promo_codes WHERE code = 'WELCOME10'",
    );
    expect(Number(promo?.times_used)).toBe(0);
    const addresses = (await agent.get('/api/v1/users/me/addresses')).body.data;
    expect(addresses.some((entry: { label: string }) => entry.label === 'Office')).toBe(false);
  });
});

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { DEMO, resetDatabase, signIn } from './helpers.js';

beforeAll(() => resetDatabase());
afterAll(() => pool.end());

const address = {
  label: 'Office',
  recipientName: 'Asha Rao',
  phone: '+91 90000 00003',
  line1: '5th floor, Tech Park, Hinjewadi Phase 1',
  city: 'Pune',
  state: 'Maharashtra',
  postalCode: '411057',
};

describe('profile', () => {
  it('updates name and phone', async () => {
    const { agent, csrfToken } = await signIn(DEMO.customer);
    const response = await agent
      .patch('/api/v1/users/me')
      .set('X-CSRF-Token', csrfToken)
      .send({ fullName: 'Asha R. Rao', phone: '+91 98765 43210' });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ fullName: 'Asha R. Rao', phone: '+91 98765 43210' });
  });

  it('changes the password only with the current password and revokes other sessions', async () => {
    const laptop = await signIn(DEMO.otherCustomer);
    const phone = await signIn(DEMO.otherCustomer);

    const wrong = await laptop.agent
      .post('/api/v1/users/me/password')
      .set('X-CSRF-Token', laptop.csrfToken)
      .send({ currentPassword: 'not-it-123', newPassword: 'new-olive-pass-7' });
    expect(wrong.status).toBe(422);

    const changed = await laptop.agent
      .post('/api/v1/users/me/password')
      .set('X-CSRF-Token', laptop.csrfToken)
      .send({ currentPassword: DEMO.otherCustomer.password, newPassword: 'new-olive-pass-7' });
    expect(changed.status).toBe(200);
    expect(changed.body.data.csrfToken).not.toBe(laptop.csrfToken);

    expect((await laptop.agent.get('/api/v1/auth/session')).body.data.user).not.toBeNull();
    expect((await phone.agent.get('/api/v1/auth/session')).body.data.user).toBeNull();

    await expect(
      signIn({ email: DEMO.otherCustomer.email, password: 'new-olive-pass-7' }),
    ).resolves.toBeTruthy();
  });
});

describe('addresses', () => {
  it('creates, lists and switches the default address', async () => {
    const { agent, csrfToken } = await signIn(DEMO.customer);
    const created = await agent
      .post('/api/v1/users/me/addresses')
      .set('X-CSRF-Token', csrfToken)
      .send({ ...address, isDefault: true });
    expect(created.status).toBe(201);
    const list = (await agent.get('/api/v1/users/me/addresses')).body.data as Array<{
      id: number;
      isDefault: boolean;
    }>;
    expect(list.filter((entry) => entry.isDefault)).toHaveLength(1);
    expect(list[0]!.id).toBe(created.body.data.id);
  });

  it('never exposes or edits another customer’s address', async () => {
    const owner = await signIn(DEMO.customer);
    const [first] = (await owner.agent.get('/api/v1/users/me/addresses')).body.data;
    const intruder = await signIn(DEMO.staff);
    const response = await intruder.agent
      .patch(`/api/v1/users/me/addresses/${first.id}`)
      .set('X-CSRF-Token', intruder.csrfToken)
      .send(address);
    expect(response.status).toBe(404);
  });

  it('soft-deletes and promotes a new default', async () => {
    const { agent, csrfToken } = await signIn(DEMO.customer);
    const before = (await agent.get('/api/v1/users/me/addresses')).body.data as Array<{
      id: number;
      isDefault: boolean;
    }>;
    const defaultAddress = before.find((entry) => entry.isDefault)!;
    const removed = await agent
      .delete(`/api/v1/users/me/addresses/${defaultAddress.id}`)
      .set('X-CSRF-Token', csrfToken);
    expect(removed.status).toBe(204);
    const after = (await agent.get('/api/v1/users/me/addresses')).body.data as Array<{
      id: number;
      isDefault: boolean;
    }>;
    expect(after).toHaveLength(before.length - 1);
    expect(after.filter((entry) => entry.isDefault)).toHaveLength(1);
  });

  it('validates addresses', async () => {
    const { agent, csrfToken } = await signIn(DEMO.customer);
    const response = await agent
      .post('/api/v1/users/me/addresses')
      .set('X-CSRF-Token', csrfToken)
      .send({ ...address, postalCode: '!', phone: 'abc' });
    expect(response.status).toBe(422);
  });
});

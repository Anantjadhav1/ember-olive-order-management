import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { app, DEMO, resetDatabase, sampleMenuItem, signIn } from './helpers.js';

beforeAll(() => resetDatabase());
afterAll(() => pool.end());

describe('role-based access control', () => {
  it('requires a session for the back office (401)', async () => {
    const response = await request(app).get('/api/v1/admin/menu-items');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('forbids customers from the back office (403)', async () => {
    const { agent } = await signIn(DEMO.customer);
    const response = await agent.get('/api/v1/admin/menu-items');
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('lets staff read the catalogue and toggle availability', async () => {
    const { agent, csrfToken } = await signIn(DEMO.staff);
    const list = await agent.get('/api/v1/admin/menu-items');
    expect(list.status).toBe(200);
    const toggle = await agent
      .patch('/api/v1/admin/menu-items/1/availability')
      .set('X-CSRF-Token', csrfToken)
      .send({ isAvailable: false });
    expect(toggle.status).toBe(200);
    expect(toggle.body.data.isAvailable).toBe(false);
  });

  it('does not let staff create or edit dishes', async () => {
    const { agent, csrfToken } = await signIn(DEMO.staff);
    const create = await agent
      .post('/api/v1/admin/menu-items')
      .set('X-CSRF-Token', csrfToken)
      .send(sampleMenuItem());
    expect(create.status).toBe(403);
    const remove = await agent.delete('/api/v1/admin/menu-items/1').set('X-CSRF-Token', csrfToken);
    expect(remove.status).toBe(403);
  });

  it('lets administrators manage the menu', async () => {
    const { agent, csrfToken } = await signIn(DEMO.admin);
    const create = await agent
      .post('/api/v1/admin/menu-items')
      .set('X-CSRF-Token', csrfToken)
      .send(sampleMenuItem({ name: 'RBAC Flatbread' }));
    expect(create.status).toBe(201);
  });

  it('only lets signed-in users read their own profile', async () => {
    expect((await request(app).get('/api/v1/users/me')).status).toBe(401);
    const { agent } = await signIn(DEMO.otherCustomer);
    const me = await agent.get('/api/v1/users/me');
    expect(me.body.data.email).toBe(DEMO.otherCustomer.email);
  });
});

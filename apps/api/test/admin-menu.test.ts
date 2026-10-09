import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { DEMO, resetDatabase, sampleMenuItem, signIn, app, type Agent } from './helpers.js';

let admin: Agent;
let csrf = '';

beforeAll(async () => {
  await resetDatabase();
  const session = await signIn(DEMO.admin);
  admin = session.agent;
  csrf = session.csrfToken;
});
afterAll(() => pool.end());

describe('menu management', () => {
  it('creates a dish with options that immediately appears on the public menu', async () => {
    const created = await admin
      .post('/api/v1/admin/menu-items')
      .set('X-CSRF-Token', csrf)
      .send(sampleMenuItem());
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ slug: 'ember-test-flatbread', priceMinor: 39_900 });
    expect(created.body.data.optionGroups[0].options).toHaveLength(2);

    const publicDish = await request(app).get('/api/v1/menu/ember-test-flatbread');
    expect(publicDish.status).toBe(200);
  });

  it('rejects a duplicate slug with 409', async () => {
    const response = await admin
      .post('/api/v1/admin/menu-items')
      .set('X-CSRF-Token', csrf)
      .send(sampleMenuItem());
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('SLUG_TAKEN');
  });

  it('rejects invalid data at the API even if a client skips validation', async () => {
    const response = await admin
      .post('/api/v1/admin/menu-items')
      .set('X-CSRF-Token', csrf)
      .send(
        sampleMenuItem({ name: 'Bad Dish', priceMinor: -100, isVegan: true, isVegetarian: false }),
      );
    expect(response.status).toBe(422);
    const paths = response.body.error.details.map((detail: { path: string }) => detail.path);
    expect(paths).toEqual(expect.arrayContaining(['priceMinor']));
  });

  it('rejects an unknown category', async () => {
    const response = await admin
      .post('/api/v1/admin/menu-items')
      .set('X-CSRF-Token', csrf)
      .send(sampleMenuItem({ name: 'Orphan Dish', categoryId: 999 }));
    expect(response.status).toBe(422);
  });

  it('updates the price, keeps option ids stable and reflects it publicly', async () => {
    const current = (await request(app).get('/api/v1/menu/ember-test-flatbread')).body.data;
    const [{ id: itemId }] = (await admin.get('/api/v1/admin/menu-items?search=ember-test')).body
      .data;
    const group = current.optionGroups[0];
    const response = await admin
      .patch(`/api/v1/admin/menu-items/${itemId}`)
      .set('X-CSRF-Token', csrf)
      .send(
        sampleMenuItem({
          priceMinor: 42_900,
          optionGroups: [
            {
              id: group.id,
              name: 'Size',
              selectionType: 'SINGLE',
              isRequired: true,
              minSelect: 1,
              maxSelect: 1,
              options: [
                { id: group.options[0].id, name: 'Regular', priceDeltaMinor: 0, isDefault: true },
                { name: 'Family', priceDeltaMinor: 20_000 },
              ],
            },
          ],
        }),
      );
    expect(response.status).toBe(200);
    const updated = (await request(app).get('/api/v1/menu/ember-test-flatbread')).body.data;
    expect(updated.priceMinor).toBe(42_900);
    expect(updated.optionGroups[0].id).toBe(group.id);
    expect(updated.optionGroups[0].options[0].id).toBe(group.options[0].id);
    expect(updated.optionGroups[0].options.map((option: { name: string }) => option.name)).toEqual([
      'Regular',
      'Family',
    ]);
  });

  it('toggles availability and archives dishes', async () => {
    const [{ id }] = (await admin.get('/api/v1/admin/menu-items?search=ember-test')).body.data;
    await admin
      .patch(`/api/v1/admin/menu-items/${id}/availability`)
      .set('X-CSRF-Token', csrf)
      .send({ isAvailable: false });
    expect(
      (await request(app).get('/api/v1/menu/ember-test-flatbread')).body.data.isAvailable,
    ).toBe(false);

    const archive = await admin.delete(`/api/v1/admin/menu-items/${id}`).set('X-CSRF-Token', csrf);
    expect(archive.status).toBe(204);
    expect((await request(app).get('/api/v1/menu/ember-test-flatbread')).status).toBe(404);

    const restore = await admin
      .post(`/api/v1/admin/menu-items/${id}/restore`)
      .set('X-CSRF-Token', csrf);
    expect(restore.body.data.archivedAt).toBeNull();
  });
});

describe('category management', () => {
  it('creates, renames and hides categories', async () => {
    const created = await admin.post('/api/v1/admin/categories').set('X-CSRF-Token', csrf).send({
      name: 'Weekend Specials',
      description: 'Only on Saturdays and Sundays.',
      sortOrder: 80,
    });
    expect(created.status).toBe(201);
    expect(created.body.data.slug).toBe('weekend-specials');

    const updated = await admin
      .patch(`/api/v1/admin/categories/${created.body.data.id}`)
      .set('X-CSRF-Token', csrf)
      .send({ name: 'Weekend Feasts', sortOrder: 80, isActive: false });
    expect(updated.body.data).toMatchObject({ name: 'Weekend Feasts', isActive: false });

    const publicList = (await request(app).get('/api/v1/categories')).body.data;
    expect(
      publicList.some((category: { name: string }) => category.name === 'Weekend Feasts'),
    ).toBe(false);

    const removed = await admin
      .delete(`/api/v1/admin/categories/${created.body.data.id}`)
      .set('X-CSRF-Token', csrf);
    expect(removed.status).toBe(204);
  });

  it('refuses to delete a category that still has dishes', async () => {
    const response = await admin.delete('/api/v1/admin/categories/1').set('X-CSRF-Token', csrf);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CATEGORY_NOT_EMPTY');
  });

  it('rejects duplicate category names', async () => {
    const response = await admin
      .post('/api/v1/admin/categories')
      .set('X-CSRF-Token', csrf)
      .send({ name: 'Desserts', slug: 'more-desserts' });
    expect(response.status).toBe(409);
  });
});

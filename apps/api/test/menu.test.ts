import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { app, resetDatabase } from './helpers.js';

beforeAll(() => resetDatabase({ orders: true }));
afterAll(() => pool.end());

interface Item {
  slug: string;
  name: string;
  priceMinor: number;
  isAvailable: boolean;
  isVegetarian: boolean;
  isVegan: boolean;
  isGlutenFree: boolean;
  category: { slug: string };
  orderCount: number;
}

const list = async (query = '') => {
  const response = await request(app).get(`/api/v1/menu${query}`);
  expect(response.status).toBe(200);
  return response.body as {
    data: Item[];
    meta: { page: number; pageSize: number; total: number; totalPages: number };
  };
};

describe('public menu', () => {
  it('paginates the full catalogue', async () => {
    const page1 = await list('?pageSize=12');
    expect(page1.meta).toMatchObject({ page: 1, pageSize: 12, total: 49, totalPages: 5 });
    expect(page1.data).toHaveLength(12);
    const page4 = await list('?pageSize=12&page=4');
    expect(page4.data).toHaveLength(12);
    expect(page4.data[0]!.slug).not.toBe(page1.data[0]!.slug);
  });

  it('searches names and descriptions', async () => {
    const result = await list('?search=burrata');
    expect(result.data.length).toBeGreaterThan(0);
    expect(
      result.data.every(
        (item) => /burrata/i.test(JSON.stringify(item)) || item.slug.includes('burrata'),
      ),
    ).toBe(true);
    const none = await list('?search=xyz-not-a-dish');
    expect(none.data).toEqual([]);
    expect(none.meta.total).toBe(0);
  });

  it('treats search wildcards literally', async () => {
    // Unescaped, "_" would match every dish; no dish actually contains an underscore.
    const underscore = await list(`?search=${encodeURIComponent('_')}`);
    expect(underscore.meta.total).toBe(0);
    // "%" only matches text with a literal percent sign ("70% dark chocolate").
    const percent = await list(`?search=${encodeURIComponent('%')}`);
    expect(percent.data.map((item) => item.slug)).toEqual(['dark-chocolate-brownie']);
  });

  it('filters by category and dietary needs', async () => {
    const pizzas = await list('?category=wood-fired-pizza&pageSize=60');
    expect(pizzas.data.length).toBe(6);
    expect(pizzas.data.every((item) => item.category.slug === 'wood-fired-pizza')).toBe(true);

    const vegan = await list('?diet=vegan&pageSize=60');
    expect(vegan.data.length).toBeGreaterThan(0);
    expect(vegan.data.every((item) => item.isVegan && item.isVegetarian)).toBe(true);

    const veganGlutenFree = await list('?diet=vegan,gluten-free&pageSize=60');
    expect(veganGlutenFree.data.every((item) => item.isVegan && item.isGlutenFree)).toBe(true);
    expect(veganGlutenFree.data.length).toBeLessThan(vegan.data.length);
  });

  it('sorts by price and popularity', async () => {
    const byPrice = await list('?sort=price-asc&availableOnly=true&pageSize=60');
    const prices = byPrice.data.map((item) => item.priceMinor);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));

    const popular = await list('?sort=popular&availableOnly=true&pageSize=60');
    const counts = popular.data.map((item) => item.orderCount);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    expect(counts[0]).toBeGreaterThan(0);
  });

  it('can hide sold-out dishes and lists them last otherwise', async () => {
    const all = await list('?pageSize=60');
    const available = await list('?availableOnly=true&pageSize=60');
    expect(available.data.every((item) => item.isAvailable)).toBe(true);
    expect(available.meta.total).toBe(all.meta.total - 1);
    expect(all.data[all.data.length - 1]!.isAvailable).toBe(false);
  });

  it('rejects invalid query parameters', async () => {
    const response = await request(app).get('/api/v1/menu?sort=random&pageSize=1000');
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns dish details with option groups and money as integers', async () => {
    const response = await request(app).get('/api/v1/menu/margherita-dop');
    expect(response.status).toBe(200);
    const dish = response.body.data;
    expect(dish.priceMinor).toBe(54_900);
    expect(dish.optionGroups.map((group: { name: string }) => group.name)).toEqual([
      'Size',
      'Extras',
    ]);
    expect(dish.optionGroups[0].options[1]).toMatchObject({
      name: '12" Classic',
      priceDeltaMinor: 12_000,
    });
    expect(dish.allergens).toEqual(['gluten', 'dairy']);
  });

  it('returns 404 for unknown dishes', async () => {
    const response = await request(app).get('/api/v1/menu/not-a-real-dish');
    expect(response.status).toBe(404);
  });

  it('lists active categories with dish counts', async () => {
    const response = await request(app).get('/api/v1/categories');
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(7);
    expect(response.body.data[0]).toMatchObject({ slug: 'small-plates', itemCount: 9 });
  });

  it('publishes the pricing configuration', async () => {
    const response = await request(app).get('/api/v1/config');
    expect(response.body.data).toMatchObject({ currency: 'INR', taxRateBps: 500 });
  });
});

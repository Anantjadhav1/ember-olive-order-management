import request from 'supertest';
import { createApp } from '../src/app.js';
import { dropAllTables, migrate, openAdminConnection } from '../src/db/migrator.js';
import { pool } from '../src/db/pool.js';
import { seedDatabase } from '../src/db/seeder.js';

export const app = createApp();

export const DEMO = {
  admin: { email: 'admin@ember-olive.test', password: 'EmberAdmin#2026' },
  staff: { email: 'staff@ember-olive.test', password: 'EmberStaff#2026' },
  customer: { email: 'guest@ember-olive.test', password: 'EmberGuest#2026' },
  otherCustomer: { email: 'rohan@ember-olive.test', password: 'EmberGuest#2026' },
} as const;

let schemaReady = false;

/**
 * Rebuilds the disposable test database (ember_olive_test): fresh schema once per test
 * file, then the demo seed. `orders: true` adds the generated order history.
 */
export async function resetDatabase({ orders = false }: { orders?: boolean } = {}) {
  if (!schemaReady) {
    const admin = await openAdminConnection();
    try {
      await dropAllTables(admin);
      await migrate(admin);
    } finally {
      await admin.end();
    }
    schemaReady = true;
  }
  const connection = await pool.getConnection();
  try {
    await seedDatabase(connection, { orders });
  } finally {
    connection.release();
  }
}

export type Agent = ReturnType<typeof request.agent>;

/** A cookie-keeping client, optionally signed in. Returns the agent and its CSRF token. */
export async function signIn(credentials?: { email: string; password: string }) {
  const agent = request.agent(app);
  if (!credentials) return { agent, csrfToken: '' };
  const response = await agent.post('/api/v1/auth/login').send(credentials);
  if (response.status !== 200) {
    throw new Error(
      `Sign-in failed for ${credentials.email}: ${response.status} ${JSON.stringify(response.body)}`,
    );
  }
  return { agent, csrfToken: String(response.body.data.csrfToken) };
}

export function sampleMenuItem(overrides: Record<string, unknown> = {}) {
  return {
    categoryId: 1,
    name: 'Ember Test Flatbread',
    shortDescription: 'A crisp flatbread used by the automated tests.',
    description:
      'A crisp flatbread with roasted garlic and herbs, created by the integration tests.',
    priceMinor: 39_900,
    imageUrl: '/media/dishes/margherita-dop-1100.webp',
    imageAlt: 'A test flatbread',
    isVegetarian: true,
    spiceLevel: 1,
    allergens: ['gluten'],
    optionGroups: [
      {
        name: 'Size',
        selectionType: 'SINGLE',
        isRequired: true,
        minSelect: 1,
        maxSelect: 1,
        options: [
          { name: 'Regular', priceDeltaMinor: 0, isDefault: true },
          { name: 'Large', priceDeltaMinor: 10_000 },
        ],
      },
    ],
    ...overrides,
  };
}

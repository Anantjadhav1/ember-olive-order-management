import { config } from '../../config/env.js';
import { closePool, pool } from '../pool.js';
import { seedDatabase } from '../seeder.js';

/**
 * Replaces all application data with the demo dataset (users, menu, promo codes and about
 * a month of order history). Refuses to run against a production database.
 */
async function main() {
  if (config.isProduction) {
    throw new Error('Seeding is disabled when NODE_ENV=production.');
  }
  const withoutOrders = process.argv.includes('--no-orders');
  const connection = await pool.getConnection();
  try {
    const summary = await seedDatabase(connection, {
      orders: !withoutOrders,
      log: (message) => console.log(`  ${message}`),
    });
    console.log(
      `Seeded ${config.db.database}: ${summary.users} users, ${summary.categories} categories, ` +
        `${summary.menuItems} dishes, ${summary.promoCodes} promo codes, ${summary.orders} orders.`,
    );
    console.log('Demo logins (local development only): see README "Demo accounts".');
  } finally {
    connection.release();
    await closePool();
  }
}

main().catch((error: unknown) => {
  console.error('Seeding failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

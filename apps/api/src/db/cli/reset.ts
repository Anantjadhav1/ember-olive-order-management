import { config } from '../../config/env.js';
import { dropAllTables, migrate, openAdminConnection } from '../migrator.js';
import { closePool, pool } from '../pool.js';
import { seedDatabase } from '../seeder.js';

/** Drops every table, re-runs all migrations and re-seeds. Local development only. */
async function main() {
  if (config.isProduction) throw new Error('db:reset is disabled when NODE_ENV=production.');
  const admin = await openAdminConnection();
  try {
    console.log(`Resetting ${config.db.database}@${config.db.host}:${config.db.port}`);
    await dropAllTables(admin);
    const applied = await migrate(admin, (message) => console.log(`  ${message}`));
    console.log(`  Applied ${applied.length} migration(s)`);
  } finally {
    await admin.end();
  }
  const connection = await pool.getConnection();
  try {
    const summary = await seedDatabase(connection, {
      log: (message) => console.log(`  ${message}`),
    });
    console.log(`Done: ${summary.menuItems} dishes and ${summary.orders} demo orders loaded.`);
  } finally {
    connection.release();
    await closePool();
  }
}

main().catch((error: unknown) => {
  console.error('Reset failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

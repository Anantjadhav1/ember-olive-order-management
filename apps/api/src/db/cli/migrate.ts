import { config } from '../../config/env.js';
import { migrate, migrationStatus, openAdminConnection } from '../migrator.js';

const statusOnly = process.argv.includes('--status');

async function main() {
  const connection = await openAdminConnection();
  try {
    if (statusOnly) {
      const status = await migrationStatus(connection);
      console.log(`Migrations for ${config.db.database}@${config.db.host}:${config.db.port}`);
      for (const row of status) {
        const state = row.checksumMismatch
          ? 'MODIFIED AFTER APPLY'
          : row.appliedAt
            ? `applied ${row.appliedAt.toISOString()}`
            : 'pending';
        console.log(`  ${row.version.padEnd(32)} ${state}`);
      }
      return;
    }
    const applied = await migrate(connection, (message) => console.log(`  ${message}`));
    console.log(
      applied.length
        ? `Applied ${applied.length} migration(s) to ${config.db.database}.`
        : `${config.db.database} is already up to date.`,
    );
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  console.error('Migration failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

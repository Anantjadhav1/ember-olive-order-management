import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql, { type Connection, type RowDataPacket } from 'mysql2/promise';
import { config } from '../config/env.js';

const here = path.dirname(fileURLToPath(import.meta.url));
/** database/ lives at the repository root, three levels above src/db (and dist/db). */
export const DATABASE_DIR = path.resolve(here, '../../../../database');
export const MIGRATIONS_DIR = path.join(DATABASE_DIR, 'migrations');

export interface MigrationFile {
  version: string;
  file: string;
  checksum: string;
  sql: string;
}

export interface MigrationStatus {
  version: string;
  appliedAt: Date | null;
  checksumMismatch: boolean;
}

/**
 * A dedicated connection for schema work. `multipleStatements` is enabled ONLY here, for
 * trusted migration files from the repository; the request-serving pool keeps it off.
 */
export async function openAdminConnection(database = config.db.database): Promise<Connection> {
  return mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database,
    multipleStatements: true,
    timezone: 'Z',
    charset: 'utf8mb4',
  });
}

export async function readMigrationFiles(): Promise<MigrationFile[]> {
  const entries = (await fs.readdir(MIGRATIONS_DIR))
    .filter((name) => /^\d{4}_[\w-]+\.sql$/.test(name))
    .sort();
  return Promise.all(
    entries.map(async (file) => {
      const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
      return {
        version: file.replace(/\.sql$/, ''),
        file,
        sql,
        checksum: crypto.createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex'),
      };
    }),
  );
}

async function ensureMigrationsTable(connection: Connection) {
  await connection.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version     VARCHAR(255) NOT NULL PRIMARY KEY,
      checksum    CHAR(64)     NOT NULL,
      applied_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4`);
}

async function appliedMigrations(connection: Connection) {
  const [rows] = await connection.query<RowDataPacket[]>(
    'SELECT version, checksum, applied_at FROM schema_migrations ORDER BY version',
  );
  return new Map(
    rows.map((row) => [
      String(row.version),
      { checksum: String(row.checksum), appliedAt: row.applied_at as Date },
    ]),
  );
}

export async function migrationStatus(connection: Connection): Promise<MigrationStatus[]> {
  await ensureMigrationsTable(connection);
  const applied = await appliedMigrations(connection);
  const files = await readMigrationFiles();
  return files.map((file) => {
    const record = applied.get(file.version);
    return {
      version: file.version,
      appliedAt: record?.appliedAt ?? null,
      checksumMismatch: Boolean(record && record.checksum !== file.checksum),
    };
  });
}

/**
 * Applies every pending migration in filename order and records it with a checksum.
 * Already-applied migrations whose file changed are reported as an error: migrations are
 * append-only, so a schema change always needs a new file.
 *
 * Note: MySQL commits DDL implicitly, so a failing migration cannot be rolled back
 * automatically. Fix the file and re-run; applied files are never re-executed.
 */
export async function migrate(connection: Connection, log: (message: string) => void = () => {}) {
  await ensureMigrationsTable(connection);
  const applied = await appliedMigrations(connection);
  const files = await readMigrationFiles();

  for (const file of files) {
    const record = applied.get(file.version);
    if (record && record.checksum !== file.checksum) {
      throw new Error(
        `Migration ${file.file} was modified after it was applied. Create a new migration instead.`,
      );
    }
  }

  const pending = files.filter((file) => !applied.has(file.version));
  for (const file of pending) {
    log(`Applying ${file.file}`);
    await connection.query(file.sql);
    await connection.query('INSERT INTO schema_migrations (version, checksum) VALUES (?, ?)', [
      file.version,
      file.checksum,
    ]);
  }
  return pending.map((file) => file.version);
}

/** Drops every table in the target database. Refuses to run in production. */
export async function dropAllTables(connection: Connection) {
  if (config.isProduction) throw new Error('Refusing to drop tables in production.');
  const [rows] = await connection.query<RowDataPacket[]>(
    'SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()',
  );
  await connection.query('SET FOREIGN_KEY_CHECKS = 0');
  try {
    for (const row of rows) {
      await connection.query(`DROP TABLE IF EXISTS ${mysql.escapeId(String(row.name))}`);
    }
  } finally {
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');
  }
}

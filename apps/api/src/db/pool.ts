import mysql, {
  type Pool,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from 'mysql2/promise';
import { config } from '../config/env.js';

/**
 * A single connection pool for the whole process.
 *
 * - DECIMAL columns come back as strings ("349.00"); money code converts them to integer
 *   minor units without floating-point maths (see @ember-olive/shared money helpers).
 * - Every connection runs in UTC and mysql2 reads/writes DATETIME values as UTC.
 */
export const pool: Pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  connectionLimit: config.db.connectionLimit,
  waitForConnections: true,
  queueLimit: 0,
  charset: 'utf8mb4',
  timezone: 'Z',
  supportBigNumbers: true,
  enableKeepAlive: true,
  connectTimeout: 10_000,
});

pool.on('connection', (connection) => {
  connection.query("SET time_zone = '+00:00'");
});

export type Queryable = Pool | PoolConnection;
export type SqlValue = string | number | bigint | boolean | Date | Buffer | null;
export type SqlParams = Array<SqlValue | SqlValue[] | SqlValue[][]>;

/**
 * Runs a SELECT. Values are always passed as `?` placeholders and escaped by the driver;
 * untrusted input is never concatenated into SQL. Dynamic identifiers (ORDER BY columns)
 * are only ever chosen from server-side allowlists.
 */
export async function select<T>(db: Queryable, sql: string, params: SqlParams = []): Promise<T[]> {
  const [rows] = await db.query<RowDataPacket[]>(sql, params);
  return rows as unknown as T[];
}

export async function selectOne<T>(
  db: Queryable,
  sql: string,
  params: SqlParams = [],
): Promise<T | null> {
  const rows = await select<T>(db, sql, params);
  return rows[0] ?? null;
}

/** Runs INSERT/UPDATE/DELETE and returns the affected-rows / insert-id header. */
export async function run(
  db: Queryable,
  sql: string,
  params: SqlParams = [],
): Promise<ResultSetHeader> {
  const [result] = await db.query<ResultSetHeader>(sql, params);
  return result;
}

/**
 * Executes `work` inside a transaction on a dedicated connection. Any thrown error rolls
 * every write back, so a business operation either fully happens or not at all.
 */
export async function withTransaction<T>(
  work: (connection: PoolConnection) => Promise<T>,
): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    throw error;
  } finally {
    connection.release();
  }
}

export async function pingDatabase(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export async function closePool() {
  await pool.end();
}

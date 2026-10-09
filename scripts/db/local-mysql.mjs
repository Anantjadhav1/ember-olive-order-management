#!/usr/bin/env node
/**
 * Runs a portable MySQL server for local development WITHOUT Docker or a system service.
 *
 *   node scripts/db/local-mysql.mjs init     # first run: initialise data dir, users and databases
 *   node scripts/db/local-mysql.mjs start    # start the server in the background
 *   node scripts/db/local-mysql.mjs run      # run it in the foreground (Ctrl+C to stop)
 *   node scripts/db/local-mysql.mjs stop     # clean shutdown
 *   node scripts/db/local-mysql.mjs status
 *
 * Expects the official MySQL "ZIP Archive" build (e.g. mysql-9.7.2-winx64.zip) extracted under
 * .local/mysql/ (or set MYSQL_HOME to its folder). Everything lives in the gitignored .local/
 * directory; delete it to remove the server completely. The server listens on 127.0.0.1 only.
 * Credentials come from the root .env file (DB_*, MYSQL_ROOT_PASSWORD).
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const LOCAL = path.join(root, '.local');
const DATA_DIR = path.join(LOCAL, 'mysql-data');
const CONFIG_FILE = path.join(LOCAL, 'my.ini');
const LOG_FILE = path.join(LOCAL, 'mysql-error.log');
const PORT = Number(process.env.DB_PORT ?? 3307);
const ROOT_PASSWORD = process.env.MYSQL_ROOT_PASSWORD ?? '';
const DB_USER = process.env.DB_USER ?? 'ember';
const DB_PASSWORD = process.env.DB_PASSWORD ?? '';
const DB_NAME = process.env.DB_NAME ?? 'ember_olive';
const DB_TEST_NAME = process.env.DB_TEST_NAME ?? 'ember_olive_test';
const exe = process.platform === 'win32' ? '.exe' : '';

function findMysqlHome() {
  if (process.env.MYSQL_HOME && fs.existsSync(process.env.MYSQL_HOME))
    return process.env.MYSQL_HOME;
  const base = path.join(LOCAL, 'mysql');
  if (!fs.existsSync(base)) return null;
  if (fs.existsSync(path.join(base, 'bin', `mysqld${exe}`))) return base;
  const child = fs
    .readdirSync(base, { withFileTypes: true })
    .find(
      (entry) =>
        entry.isDirectory() && fs.existsSync(path.join(base, entry.name, 'bin', `mysqld${exe}`)),
    );
  return child ? path.join(base, child.name) : null;
}

const home = findMysqlHome();
if (!home) {
  console.error(
    'MySQL binaries not found. Download the official ZIP archive (https://dev.mysql.com/downloads/mysql/,\n' +
      '"Windows (x86, 64-bit), ZIP Archive") and extract it into .local/mysql/, or set MYSQL_HOME.',
  );
  process.exit(1);
}
const mysqld = path.join(home, 'bin', `mysqld${exe}`);
const slash = (value) => value.replaceAll('\\', '/');

function writeConfig() {
  fs.mkdirSync(LOCAL, { recursive: true });
  fs.writeFileSync(
    CONFIG_FILE,
    [
      '[mysqld]',
      `basedir=${slash(home)}`,
      `datadir=${slash(DATA_DIR)}`,
      `port=${PORT}`,
      'bind-address=127.0.0.1',
      // The X Protocol plugin would also need port 33060, which another MySQL may own.
      'mysqlx=OFF',
      'character-set-server=utf8mb4',
      'collation-server=utf8mb4_0900_ai_ci',
      "default-time-zone='+00:00'",
      `log-error=${slash(LOG_FILE)}`,
      'max_connections=200',
      '',
      '[client]',
      `port=${PORT}`,
      'host=127.0.0.1',
      '',
    ].join('\n'),
  );
}

function portOpen() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port: PORT });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}

async function waitForPort(open, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if ((await portOpen()) === open) return true;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

async function start() {
  if (await portOpen()) {
    console.log(`Something is already listening on 127.0.0.1:${PORT} (MySQL already running?).`);
    return;
  }
  if (!fs.existsSync(DATA_DIR)) throw new Error('No data directory yet. Run "init" first.');
  writeConfig();
  const child = spawn(mysqld, [`--defaults-file=${CONFIG_FILE}`], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();
  if (!(await waitForPort(true))) throw new Error(`MySQL did not start. See ${LOG_FILE}`);
  console.log(`MySQL running on 127.0.0.1:${PORT} (pid ${child.pid}).`);
}

/** Foreground mode: useful in a dedicated terminal tab, or where detached processes get reaped. */
async function run() {
  if (await portOpen()) {
    console.log(`Something is already listening on 127.0.0.1:${PORT}.`);
    return;
  }
  if (!fs.existsSync(DATA_DIR)) throw new Error('No data directory yet. Run "init" first.');
  writeConfig();
  console.log(`MySQL running on 127.0.0.1:${PORT}. Press Ctrl+C to stop.`);
  const child = spawn(mysqld, [`--defaults-file=${CONFIG_FILE}`], {
    stdio: 'inherit',
    windowsHide: true,
  });
  await new Promise((resolve) => child.on('exit', resolve));
}

async function rootConnection(password = ROOT_PASSWORD) {
  return mysql.createConnection({
    host: '127.0.0.1',
    port: PORT,
    user: 'root',
    password,
    multipleStatements: false,
  });
}

async function stop() {
  if (!(await portOpen())) {
    console.log('MySQL is not running.');
    return;
  }
  const connection = await rootConnection();
  await connection.query('SHUTDOWN');
  await connection.end();
  await waitForPort(false);
  console.log('MySQL stopped.');
}

async function init() {
  if (fs.existsSync(DATA_DIR)) {
    console.log(`Data directory already exists (${DATA_DIR}); starting it instead.`);
    await start();
    return;
  }
  writeConfig();
  console.log('Initialising data directory…');
  const result = spawnSync(
    mysqld,
    [`--defaults-file=${CONFIG_FILE}`, '--initialize-insecure', '--console'],
    {
      encoding: 'utf8',
      windowsHide: true,
    },
  );
  if (result.status !== 0) {
    console.error(result.stderr || result.stdout);
    throw new Error('mysqld --initialize-insecure failed');
  }
  await start();

  // Fresh servers have a passwordless root account bound to localhost; secure it first.
  const connection = await rootConnection('');
  try {
    await connection.query('ALTER USER ? @? IDENTIFIED BY ?', ['root', 'localhost', ROOT_PASSWORD]);
    for (const database of [DB_NAME, DB_TEST_NAME]) {
      await connection.query(
        `CREATE DATABASE IF NOT EXISTS ${mysql.escapeId(database)} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`,
      );
    }
    for (const host of ['localhost', '127.0.0.1', '::1']) {
      await connection.query('CREATE USER IF NOT EXISTS ?@? IDENTIFIED BY ?', [
        DB_USER,
        host,
        DB_PASSWORD,
      ]);
      for (const database of [DB_NAME, DB_TEST_NAME]) {
        await connection.query(`GRANT ALL PRIVILEGES ON ${mysql.escapeId(database)}.* TO ?@?`, [
          DB_USER,
          host,
        ]);
      }
    }
  } finally {
    await connection.end();
  }
  console.log(`Created databases ${DB_NAME} and ${DB_TEST_NAME} for user ${DB_USER}.`);
  console.log('Next: npm run db:migrate && npm run db:seed');
}

async function status() {
  const running = await portOpen();
  console.log(`MySQL home: ${home}`);
  console.log(`Data dir:   ${DATA_DIR}${fs.existsSync(DATA_DIR) ? '' : ' (not initialised)'}`);
  console.log(`Status:     ${running ? `listening on 127.0.0.1:${PORT}` : 'stopped'}`);
}

const command = process.argv[2] ?? 'status';
const commands = { init, start, run, stop, status };
if (!(command in commands)) {
  console.error(`Unknown command "${command}". Use init, start, run, stop or status.`);
  process.exit(1);
}
commands[command]().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

import http from 'node:http';
import { createApp } from './app.js';
import { config } from './config/env.js';
import { logger } from './config/logger.js';
import { closePool, pingDatabase } from './db/pool.js';
import { attachRealtime } from './realtime/socket.js';

const app = createApp();
const server = http.createServer(app);
const realtime = attachRealtime(server);

server.listen(config.port, config.host, async () => {
  logger.info(`EMBER & OLIVE API listening on http://${config.host}:${config.port}/api/v1`);
  logger.info('Realtime updates available on /socket.io');
  if (!(await pingDatabase())) {
    logger.warn(
      'Database is not reachable yet. Requests that need it will return 503 until it is.',
    );
  }
});

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutting down gracefully');
  const forceExit = setTimeout(() => process.exit(1), 10_000);
  forceExit.unref();
  // Closes every socket, then the HTTP server (which stops accepting new requests).
  await realtime.close().catch(() => undefined);
  await closePool().catch(() => undefined);
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) =>
  logger.error({ err: reason }, 'Unhandled promise rejection'),
);

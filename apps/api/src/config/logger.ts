import { pino, type LoggerOptions } from 'pino';
import { config } from './env.js';

/**
 * Structured JSON logging. Secrets never reach the logs: cookies, auth headers, passwords,
 * session ids and CSRF tokens are redacted wherever they appear.
 */
const options: LoggerOptions = {
  level: config.logLevel,
  base: { service: 'ember-olive-api' },
  redact: {
    paths: [
      'req.headers.cookie',
      'req.headers.authorization',
      'req.headers["x-csrf-token"]',
      'res.headers["set-cookie"]',
      '*.password',
      '*.currentPassword',
      '*.newPassword',
      '*.passwordHash',
      '*.password_hash',
      '*.csrfToken',
      '*.sessionId',
    ],
    censor: '[redacted]',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
};

const usePretty = !config.isProduction && !config.isTest && process.stdout.isTTY;

export const logger = usePretty
  ? pino({
      ...options,
      transport: { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } },
    })
  : pino(options);

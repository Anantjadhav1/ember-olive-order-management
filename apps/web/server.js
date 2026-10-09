/**
 * Production server for the EMBER & OLIVE web app.
 *
 * - Serves the hashed client assets with long-lived caching.
 * - Proxies /api and /socket.io (including WebSocket upgrades) to the API, so the browser
 *   only ever talks to one origin and the session cookie stays first-party.
 * - Server-renders every other request with React Router, adding a per-request CSP nonce.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequestHandler } from '@react-router/express';
import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import { createProxyMiddleware } from 'http-proxy-middleware';

const here = path.dirname(fileURLToPath(import.meta.url));
const rootEnv = path.resolve(here, '../../.env');
if (fs.existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const PORT = Number(process.env.WEB_PORT ?? process.env.PORT ?? 3000);
const HOST = process.env.WEB_HOST ?? '0.0.0.0';
const API_ORIGIN = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000';
const clientDir = path.join(here, 'build/client');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY ?? 'loopback');

// 1. API + realtime proxy (before compression so streaming and upgrades are untouched).
const apiProxy = createProxyMiddleware({
  target: API_ORIGIN,
  pathFilter: ['/api', '/socket.io'],
  ws: true,
  xfwd: true,
  changeOrigin: false,
});
app.use(apiProxy);

// 2. Security headers with a nonce-based Content Security Policy.
app.use((_req, res, next) => {
  res.locals.cspNonce = crypto.randomBytes(16).toString('base64');
  next();
});
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", (_req, res) => `'nonce-${res.locals.cspNonce}'`],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        mediaSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        upgradeInsecureRequests:
          process.env.NODE_ENV === 'production' && process.env.FORCE_HTTPS === 'true' ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
    hsts: process.env.FORCE_HTTPS === 'true',
  }),
);
app.use(compression());

// 3. Static files.
app.use(
  '/assets',
  express.static(path.join(clientDir, 'assets'), { immutable: true, maxAge: '1y' }),
);
app.use('/media', express.static(path.join(clientDir, 'media'), { maxAge: '30d' }));
app.use(express.static(clientDir, { maxAge: '1h', index: false }));

// 4. Server-side rendering.
app.all(
  '*splat',
  createRequestHandler({
    build: () => import('./build/server/index.js'),
    getLoadContext: (_req, res) => ({ cspNonce: res.locals.cspNonce }),
  }),
);

const server = app.listen(PORT, HOST, () => {
  console.warn(`EMBER & OLIVE web listening on http://localhost:${PORT} (API: ${API_ORIGIN})`);
});
server.on('upgrade', apiProxy.upgrade);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}

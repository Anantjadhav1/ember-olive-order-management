import crypto from 'node:crypto';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { config } from './config/env.js';
import { logger } from './config/logger.js';
import { loadUser } from './middleware/auth.js';
import { csrfProtection } from './middleware/csrf.js';
import { buildOpenApi } from './docs/openapi.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { apiRateLimiter } from './middleware/rate-limit.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { cartRouter } from './modules/cart/cart.routes.js';
import { categoriesRouter } from './modules/categories/categories.routes.js';
import { configRouter } from './modules/config/config.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { menuRouter } from './modules/menu/menu.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { ordersRouter } from './modules/orders/orders.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { sessionMiddleware } from './session/session.js';

const REQUEST_ID_PATTERN = /^[\w-]{8,64}$/;

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  // Behind the web server / a reverse proxy, trust X-Forwarded-* from that hop only.
  app.set('trust proxy', config.trustProxy);

  app.use(
    pinoHttp({
      logger,
      genReqId(req, res) {
        const incoming = req.headers['x-request-id'];
        const id =
          typeof incoming === 'string' && REQUEST_ID_PATTERN.test(incoming)
            ? incoming
            : crypto.randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      autoLogging: { ignore: (req) => req.url === '/api/v1/health' },
      customLogLevel(_req, res, error) {
        if (error || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
    }),
  );

  // JSON-only API: lock the content security policy down completely.
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );

  // Strict CORS: only the configured web origins, with credentials (session cookie).
  app.use(
    cors({
      origin(origin, callback) {
        callback(null, !origin || config.webOrigins.includes(origin));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id'],
      maxAge: 600,
    }),
  );

  app.use(express.json({ limit: '100kb' }));

  const api = express.Router();
  api.use(apiRateLimiter);
  // Health checks stay cheap: no session lookup.
  api.use('/health', healthRouter);
  // Machine-readable API description (also committed as docs/openapi.json).
  let openApi: ReturnType<typeof buildOpenApi> | undefined;
  api.get('/openapi.json', (_req, res) => {
    openApi ??= buildOpenApi();
    res.json(openApi);
  });

  // Session -> current user -> CSRF checks, for everything below.
  api.use(sessionMiddleware);
  api.use(loadUser);
  api.use(csrfProtection);

  api.use('/config', configRouter);
  api.use('/auth', authRouter);
  api.use('/users', usersRouter);
  api.use('/categories', categoriesRouter);
  api.use('/menu', menuRouter);
  api.use('/cart', cartRouter);
  api.use('/orders', ordersRouter);
  api.use('/notifications', notificationsRouter);
  api.use('/admin', adminRouter);
  app.use('/api/v1', api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

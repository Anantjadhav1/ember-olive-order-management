import { Router } from 'express';
import { pingDatabase } from '../../db/pool.js';

const startedAt = Date.now();

export const healthRouter = Router();

/**
 * Liveness + readiness in one response. Returns 503 when the database is unreachable so
 * load balancers and Docker health checks can react, while still describing the problem.
 */
healthRouter.get('/', async (_req, res) => {
  const databaseUp = await pingDatabase();
  res.status(databaseUp ? 200 : 503).json({
    data: {
      status: databaseUp ? 'ok' : 'degraded',
      database: databaseUp ? 'up' : 'down',
      uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      version: process.env.npm_package_version ?? '1.0.0',
      timestamp: new Date().toISOString(),
    },
  });
});

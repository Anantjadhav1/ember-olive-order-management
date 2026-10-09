import type { DashboardRange } from '@ember-olive/shared';
import type { RequestHandler } from 'express';
import { analyticsService } from './analytics.service.js';

export const analyticsController = {
  dashboard: (async (req, res) => {
    const { range } = res.locals.query as { range: DashboardRange };
    res.set('Cache-Control', 'no-store');
    res.json({ data: await analyticsService.dashboard(range, req.user!.role) });
  }) satisfies RequestHandler,
};

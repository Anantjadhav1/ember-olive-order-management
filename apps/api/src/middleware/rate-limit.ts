import { rateLimit, type Options } from 'express-rate-limit';
import { config } from '../config/env.js';

const handler: Options['handler'] = (req, res, _next, options) => {
  res.status(options.statusCode).json({
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many attempts. Please wait a few minutes and try again.',
      requestId: String(req.id ?? ''),
    },
  });
};

/** Brute-force protection for sign-in and registration (per client IP). */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: config.rateLimit.authMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler,
});

/** A generous global ceiling that blunts scraping and accidental request loops. */
export const apiRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: config.rateLimit.apiMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler,
  skip: (req) => req.path === '/health',
});

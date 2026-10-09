import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { zodIssuesToDetails } from '../lib/validation.js';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new HttpError(404, 'ROUTE_NOT_FOUND', `No endpoint matches ${req.method} ${req.path}.`));
};

const DB_UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'PROTOCOL_CONNECTION_LOST',
  'ETIMEDOUT',
  'ENOTFOUND',
]);

/**
 * Central error handler: every error becomes a predictable JSON body
 *   { error: { code, message, details?, requestId } }
 * Unexpected errors are logged with full detail but reported to clients generically.
 */
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  const requestId = String(req.id ?? '');

  if (res.headersSent) {
    req.log?.error({ err: error }, 'Error after response started');
    return;
  }

  if (error instanceof HttpError) {
    if (error.status >= 500) req.log?.error({ err: error }, error.message);
    res.status(error.status).json({
      error: { code: error.code, message: error.message, details: error.details, requestId },
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Some fields need attention.',
        details: zodIssuesToDetails(error.issues),
        requestId,
      },
    });
    return;
  }

  // Malformed JSON bodies and oversized payloads from express.json().
  const bodyError = error as { type?: string; status?: number };
  if (bodyError.type === 'entity.parse.failed') {
    res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'The request body is not valid JSON.', requestId },
    });
    return;
  }
  if (bodyError.type === 'entity.too.large') {
    res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'The request body is too large.', requestId },
    });
    return;
  }

  const code = (error as { code?: string }).code;
  if (code && DB_UNAVAILABLE_CODES.has(code)) {
    req.log?.error({ err: error }, 'Database unavailable');
    res.status(503).json({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'The service is temporarily unavailable. Please try again shortly.',
        requestId,
      },
    });
    return;
  }

  req.log?.error({ err: error }, 'Unhandled error');
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong on our side. Please try again.',
      requestId,
    },
  });
};

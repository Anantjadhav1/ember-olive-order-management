import type { ValidationIssue } from '@ember-olive/shared';
import type { RequestHandler } from 'express';
import type { z } from 'zod';

export function zodIssuesToDetails(issues: z.core.$ZodIssue[]): ValidationIssue[] {
  return issues.map((issue) => ({
    path: issue.path.map(String).join('.') || '(root)',
    message: issue.message,
  }));
}

type Source = 'body' | 'query' | 'params';

/**
 * Validates and replaces req.body / req.query / req.params with the parsed (and stripped)
 * output of a Zod schema. Unknown fields are dropped, so a client can never smuggle in
 * values such as prices or roles. Invalid input becomes a 422 with field-level details.
 *
 * Express 5 exposes req.query through a getter, so parsed query values are stored on
 * res.locals.query instead of overwriting the property.
 */
export function validate<S extends z.ZodType>(source: Source, schema: S): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      next(result.error);
      return;
    }
    if (source === 'query') {
      res.locals.query = result.data;
    } else if (source === 'params') {
      res.locals.params = result.data;
    } else {
      req.body = result.data;
    }
    next();
  };
}

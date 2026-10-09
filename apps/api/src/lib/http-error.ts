import type { ValidationIssue } from '@ember-olive/shared';

/**
 * An expected, client-facing error. Anything else that reaches the error handler is
 * treated as an unexpected 500 and its details are logged, never sent to the client.
 */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ValidationIssue[] | undefined;

  constructor(status: number, code: string, message: string, details?: ValidationIssue[]) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message: string, details?: ValidationIssue[]) =>
  new HttpError(400, 'BAD_REQUEST', message, details);
export const validationError = (
  details: ValidationIssue[],
  message = 'Some fields need attention.',
) => new HttpError(422, 'VALIDATION_ERROR', message, details);
export const unauthorized = (message = 'Please sign in to continue.') =>
  new HttpError(401, 'UNAUTHENTICATED', message);
export const forbidden = (message = 'You do not have permission to do that.') =>
  new HttpError(403, 'FORBIDDEN', message);
export const notFound = (message = 'We could not find that.') =>
  new HttpError(404, 'NOT_FOUND', message);
export const conflict = (code: string, message: string) => new HttpError(409, code, message);

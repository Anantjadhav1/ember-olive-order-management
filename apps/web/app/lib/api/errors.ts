import type { ApiErrorBody, ValidationIssue } from '@ember-olive/shared';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ValidationIssue[];
  readonly requestId: string | undefined;

  constructor(
    status: number,
    code: string,
    message: string,
    details: ValidationIssue[] = [],
    requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }

  get isNetworkError() {
    return this.status === 0;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Builds an ApiError from a non-2xx response, tolerating non-JSON bodies. */
export function toApiError(status: number, payload: unknown): ApiError {
  const body = payload as Partial<ApiErrorBody> | null;
  if (body?.error?.message) {
    return new ApiError(
      status,
      body.error.code ?? 'ERROR',
      body.error.message,
      body.error.details ?? [],
      body.error.requestId,
    );
  }
  if (status === 404) return new ApiError(status, 'NOT_FOUND', 'We could not find that.');
  // The API always answers with a JSON error body; a bare 5xx means a proxy could not reach it.
  if (status >= 500)
    return new ApiError(
      status,
      'SERVICE_UNAVAILABLE',
      'The ordering service is not reachable right now. Please try again in a moment.',
    );
  return new ApiError(status, 'ERROR', 'The request could not be completed.');
}

export const NETWORK_ERROR_MESSAGE =
  'We could not reach the EMBER & OLIVE servers. Check your connection and try again.';

/** A friendly message for any thrown value. */
export function getErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (isApiError(error)) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

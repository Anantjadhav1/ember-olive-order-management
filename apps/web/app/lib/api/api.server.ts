import { toApiError, ApiError } from './errors';
import type { JsonFetcher } from './fetcher';

/**
 * Server-only API access used by route loaders during SSR. The `.server` suffix keeps this
 * module (and process.env) out of the browser bundle.
 */
const API_BASE = (process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000').replace(/\/$/, '');

export const serverFetcher: JsonFetcher = async <T>(path: string): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api/v1${path}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw new ApiError(503, 'API_UNAVAILABLE', 'The menu service is temporarily unavailable.');
  }
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) throw toApiError(response.status, payload);
  return payload as T;
};

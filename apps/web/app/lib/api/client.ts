import type { ApiData, SessionDto } from '@ember-olive/shared';
import { ApiError, NETWORK_ERROR_MESSAGE, toApiError } from './errors';

/**
 * Browser API client. Requests go to the same origin (/api/v1), which the web server
 * proxies to the API, so the HttpOnly session cookie is sent automatically.
 *
 * Authenticated writes must carry the synchronizer CSRF token issued by the API. The token
 * lives in memory only (never in localStorage) and is refreshed from /auth/session.
 */
let csrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  json?: unknown;
  /** Internal: prevents infinite CSRF refresh loops. */
  retried?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { json, retried, headers: initHeaders, ...init } = options;
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(initHeaders);
  headers.set('Accept', 'application/json');
  let body: BodyInit | undefined;
  if (json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(json);
  }
  if (UNSAFE_METHODS.has(method) && csrfToken) headers.set('X-CSRF-Token', csrfToken);

  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      ...init,
      method,
      headers,
      body,
      credentials: 'same-origin',
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'NETWORK_ERROR', NETWORK_ERROR_MESSAGE);
  }

  if (response.status === 204) return undefined as T;
  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = toApiError(response.status, payload);
    // The session may have rotated (e.g. after logging in elsewhere). Refresh the token once.
    if (error.code === 'CSRF_INVALID' && !retried) {
      await refreshSession();
      return apiRequest<T>(path, { ...options, retried: true });
    }
    throw error;
  }
  return payload as T;
}

export async function fetchSession(): Promise<SessionDto> {
  const response = await apiRequest<ApiData<SessionDto>>('/auth/session');
  setCsrfToken(response.data.csrfToken);
  return response.data;
}

async function refreshSession() {
  try {
    await fetchSession();
  } catch {
    setCsrfToken(null);
  }
}

/** Convenience helpers that unwrap the { data } envelope. */
export async function apiGet<T>(path: string, init?: RequestOptions): Promise<T> {
  const response = await apiRequest<ApiData<T>>(path, { ...init, method: 'GET' });
  return response.data;
}

export async function apiSend<T>(
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  json?: unknown,
): Promise<T> {
  const response = await apiRequest<ApiData<T> | undefined>(path, { method, json });
  return response?.data as T;
}

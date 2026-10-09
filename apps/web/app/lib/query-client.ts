import { QueryClient } from '@tanstack/react-query';
import { isApiError } from './api/errors';

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry(failureCount, error) {
          // Do not retry client errors (validation, auth, not found); retry transient ones.
          if (isApiError(error) && error.status >= 400 && error.status < 500) return false;
          return failureCount < 2;
        },
      },
      mutations: { retry: false },
    },
  });
}

/**
 * For SSR loaders: no retries (a failed prefetch should not delay the page; the browser
 * retries instead) and no dehydration of failed queries.
 */
export function createServerQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
  });
}

let browserQueryClient: QueryClient | undefined;

/**
 * On the server a fresh client is created per request so user data never leaks between
 * requests. In the browser a single client is shared by components and clientLoaders.
 */
export function getQueryClient() {
  if (typeof window === 'undefined') return createQueryClient();
  browserQueryClient ??= createQueryClient();
  return browserQueryClient;
}

export { createQueryClient };

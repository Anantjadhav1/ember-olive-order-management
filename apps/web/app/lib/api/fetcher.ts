import { apiRequest } from './client';

/**
 * A fetcher returns the full JSON payload for a GET path such as "/menu?page=2".
 * Query factories accept one so the same query definition can run in the browser
 * (this default) or inside an SSR loader (the server fetcher from api.server.ts).
 */
export type JsonFetcher = <T>(path: string) => Promise<T>;

export const browserFetcher: JsonFetcher = <T>(path: string) => apiRequest<T>(path);

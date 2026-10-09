import { isStaffRole, type Role, type SessionDto } from '@ember-olive/shared';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { redirect } from 'react-router';
import { fetchSession } from '~/lib/api/client';
import { isApiError } from '~/lib/api/errors';
import { queryKeys } from '~/lib/api/query-keys';
import { getQueryClient } from '~/lib/query-client';

export const sessionQueryOptions = queryOptions({
  queryKey: queryKeys.session,
  queryFn: fetchSession,
  staleTime: 5 * 60_000,
  retry: false,
});

/** Current user, loaded in the browser. During SSR the user is treated as unknown. */
export function useSession() {
  const query = useQuery({ ...sessionQueryOptions, enabled: typeof window !== 'undefined' });
  const user = query.data?.user ?? null;
  return {
    user,
    isLoading: query.isPending,
    isAuthenticated: Boolean(user),
    isStaff: isStaffRole(user?.role),
    isAdmin: user?.role === 'ADMIN',
    error: query.error,
  };
}

/**
 * Route guard for clientLoaders: resolves the session (from cache when fresh) and
 * redirects to the login page, preserving the destination, when access is not allowed.
 * The API enforces the same rules on every request; this only improves navigation.
 */
export async function requireSession(
  request: Request,
  roles?: readonly Role[],
): Promise<NonNullable<SessionDto['user']>> {
  const queryClient = getQueryClient();
  let session: SessionDto;
  try {
    session = await queryClient.ensureQueryData(sessionQueryOptions);
  } catch (error) {
    // An outage is not the same as being signed out: show the error instead of a login page.
    if (isApiError(error) && (error.status === 0 || error.status >= 500)) throw error;
    session = { user: null, csrfToken: null };
  }
  const url = new URL(request.url);
  if (!session.user) {
    const target = `${url.pathname}${url.search}`;
    throw redirect(`/account/login?redirect=${encodeURIComponent(target)}`);
  }
  if (roles && !roles.includes(session.user.role)) {
    throw redirect(isStaffRole(session.user.role) ? '/admin' : '/account/orders?denied=1');
  }
  return session.user;
}

/** Sends already-signed-in users away from the login/register pages. */
export async function redirectIfSignedIn(request: Request) {
  const queryClient = getQueryClient();
  try {
    const session = await queryClient.ensureQueryData(sessionQueryOptions);
    if (session.user) {
      const url = new URL(request.url);
      throw redirect(safeRedirect(url.searchParams.get('redirect'), session.user.role));
    }
  } catch (error) {
    if (error instanceof Response) throw error;
  }
  return null;
}

/** Only allows same-site relative redirects, preventing open-redirect abuse. */
export function safeRedirect(target: string | null | undefined, role?: Role): string {
  const fallback = isStaffRole(role) ? '/admin' : '/menu';
  if (!target || !target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\')) {
    return fallback;
  }
  return target;
}

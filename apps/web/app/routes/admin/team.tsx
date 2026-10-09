import { ROLE_LABELS, ROLES, type AdminUserDto, type Role } from '@ember-olive/shared';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ErrorState, PageSkeleton } from '~/components/feedback/states';
import { Badge } from '~/components/ui/badge';
import { Switch } from '~/components/ui/controls';
import { Input, NativeSelect } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { AdminPageHeader } from '~/features/admin/admin-ui';
import { adminUsersQuery, useUpdateUser } from '~/features/admin/api';
import { requireSession, useSession } from '~/features/auth/session';
import { useDebouncedValue } from '~/hooks/use-debounced-value';
import { getErrorMessage } from '~/lib/api/errors';
import { formatDate, formatRelativeTime } from '~/lib/format';
import { cn } from '~/lib/utils';
import type { Route } from './+types/team';

export function meta() {
  return [{ title: 'Team · Operations · EMBER & OLIVE' }];
}

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  await requireSession(request, ['ADMIN']);
  return null;
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
  return <PageSkeleton />;
}

function UserRow({ user, isSelf }: { user: AdminUserDto; isSelf: boolean }) {
  const update = useUpdateUser();
  const change = (changes: { role?: Role; isActive?: boolean }, message: string) =>
    update.mutate(
      { id: user.id, changes },
      {
        onSuccess: () =>
          toast.success(message, { description: 'Their existing sessions were signed out.' }),
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  return (
    <li className={cn('flex flex-wrap items-center gap-4 p-4', !user.isActive && 'opacity-60')}>
      <div className="min-w-0 flex-1 basis-56">
        <p className="flex items-center gap-2 font-semibold">
          {user.fullName}
          {isSelf ? <Badge tone="olive">You</Badge> : null}
          {!user.isActive ? <Badge tone="dark">Deactivated</Badge> : null}
        </p>
        <p className="truncate text-xs text-charcoal-600">
          {user.email} · joined {formatDate(user.createdAt)} · {user.orderCount} orders
          {user.lastLoginAt ? ` · last seen ${formatRelativeTime(user.lastLoginAt)}` : ''}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Label htmlFor={`role-${user.id}`} className="sr-only">
          Role for {user.fullName}
        </Label>
        <NativeSelect
          id={`role-${user.id}`}
          value={user.role}
          disabled={isSelf || update.isPending}
          onChange={(event) => {
            const role = event.target.value as Role;
            change({ role }, `${user.fullName} is now ${ROLE_LABELS[role].toLowerCase()}`);
          }}
          className="h-10 w-44 text-sm"
        >
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex items-center gap-2">
        <Switch
          id={`active-${user.id}`}
          checked={user.isActive}
          disabled={isSelf || update.isPending}
          onCheckedChange={(isActive) =>
            change({ isActive }, `${user.fullName} ${isActive ? 'reactivated' : 'deactivated'}`)
          }
        />
        <Label htmlFor={`active-${user.id}`} className="w-16 font-medium">
          {user.isActive ? 'Active' : 'Inactive'}
        </Label>
      </div>
    </li>
  );
}

export default function TeamPage() {
  const { user: me } = useSession();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebouncedValue(search.trim(), 300);
  const { data, isPending, isError, error, refetch } = useQuery(
    adminUsersQuery({ search: debounced || undefined, role: role || undefined, page }),
  );

  return (
    <>
      <AdminPageHeader
        title="Team & customers"
        description="Give colleagues staff or administrator access, or deactivate accounts. You cannot change your own access."
      />
      <div className="mb-6 flex flex-wrap items-end gap-3 rounded-2xl border border-sand-300 bg-paper p-4">
        <div className="relative w-full sm:w-72">
          <Label htmlFor="team-search" className="sr-only">
            Search people
          </Label>
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-charcoal-500"
            aria-hidden="true"
          />
          <Input
            id="team-search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value.slice(0, 80));
              setPage(1);
            }}
            placeholder="Name or email"
            className="h-10 pl-11"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="team-role" className="text-xs">
            Role
          </Label>
          <NativeSelect
            id="team-role"
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setPage(1);
            }}
            className="h-10 w-44 text-sm"
          >
            <option value="">Everyone</option>
            {ROLES.map((option) => (
              <option key={option} value={option}>
                {ROLE_LABELS[option]}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      {isPending ? (
        <PageSkeleton className="py-0" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <ul className="divide-y divide-sand-300 overflow-hidden rounded-2xl border border-sand-300 bg-paper">
            {data.data.map((user) => (
              <UserRow key={user.id} user={user} isSelf={user.id === me?.id} />
            ))}
          </ul>
          {data.meta.totalPages > 1 ? (
            <div className="mt-6 flex items-center justify-center gap-3 text-sm">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
                className="font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <span className="tabular-nums">
                Page {data.meta.page} of {data.meta.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= data.meta.totalPages}
                onClick={() => setPage((value) => value + 1)}
                className="font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}

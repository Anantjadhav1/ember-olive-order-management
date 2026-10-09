import type { NotificationDto } from '@ember-olive/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { Link } from 'react-router';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { useSession } from '~/features/auth/session';
import { useRealtimeStatus } from '~/features/orders/realtime';
import { apiGet, apiSend } from '~/lib/api/client';
import { queryKeys } from '~/lib/api/query-keys';
import { formatRelativeTime } from '~/lib/format';
import { cn } from '~/lib/utils';

interface NotificationList {
  items: NotificationDto[];
  unreadCount: number;
}

/** In-app notifications (order status changes). Refreshed by realtime events. */
export function NotificationBell({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const { user } = useSession();
  const realtime = useRealtimeStatus();
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: queryKeys.notifications,
    queryFn: () => apiGet<NotificationList>('/notifications?limit=8'),
    enabled: Boolean(user),
    staleTime: 60_000,
    // Socket events refresh this instantly; poll only while the live connection is down.
    refetchInterval: realtime === 'connected' ? false : 60_000,
  });
  const markAllRead = useMutation({
    mutationFn: () => apiSend<void>('POST', '/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
  });

  if (!user) return null;
  const unread = data?.unreadCount ?? 0;

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (!open && unread > 0) markAllRead.mutate();
      }}
    >
      <DropdownMenuTrigger
        className={cn(
          'relative inline-flex size-11 items-center justify-center rounded-full transition-colors',
          tone === 'dark' ? 'hover:bg-charcoal-950/[0.06]' : 'hover:bg-ivory/10',
        )}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
      >
        <Bell className="size-5" aria-hidden="true" />
        {unread > 0 ? (
          <span className="absolute top-2 right-2 inline-flex size-2.5 animate-pulse-ring rounded-full bg-ember-400" />
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Order updates</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {data?.items.length ? (
          data.items.map((item) => (
            <DropdownMenuItem key={item.id} asChild className="items-start">
              <Link to={item.orderNumber ? `/track-order/${item.orderNumber}` : '/account/orders'}>
                <span
                  className={cn(
                    'mt-1.5 size-2 shrink-0 rounded-full',
                    item.readAt ? 'bg-sand-400' : 'bg-ember-400',
                  )}
                  aria-hidden="true"
                />
                <span className="min-w-0 space-y-0.5">
                  <span className="block font-semibold text-charcoal-950">{item.title}</span>
                  <span className="block text-xs leading-snug font-normal text-charcoal-600">
                    {item.body}
                  </span>
                  <span className="block text-[0.7rem] font-normal text-charcoal-500">
                    {formatRelativeTime(item.createdAt)}
                  </span>
                </span>
              </Link>
            </DropdownMenuItem>
          ))
        ) : (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            No updates yet. We will let you know as your order moves.
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

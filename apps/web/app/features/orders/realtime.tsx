import {
  ORDER_STATUS_META,
  type OrderRealtimeEvent,
  type RealtimeServerEvents,
} from '@ember-olive/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';
import { io, type Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { useSession } from '~/features/auth/session';
import { queryKeys } from '~/lib/api/query-keys';

export type RealtimeStatus = 'idle' | 'connecting' | 'connected' | 'disconnected';

/* A tiny external store so any component can show the live-connection state. */
let status: RealtimeStatus = 'idle';
const listeners = new Set<() => void>();
function setStatus(next: RealtimeStatus) {
  status = next;
  listeners.forEach((listener) => listener());
}

export function useRealtimeStatus(): RealtimeStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => status,
    () => 'idle',
  );
}

/**
 * Connects to Socket.IO while a user is signed in. The server places each socket in the
 * user's private room (and the staff room for STAFF/ADMIN), so nobody can listen to
 * another customer's orders. Events are only notifications: on every event (and after
 * every reconnect) we invalidate the affected queries and refetch authoritative data.
 *
 * When the server closes the connection itself (sign-out in another tab, a password
 * change, or an administrator changing this account's access) the session is re-checked,
 * so the interface reflects the new state instead of silently going stale.
 */
export function RealtimeBridge() {
  const { user, isStaff } = useSession();
  const queryClient = useQueryClient();
  const userId = user?.id;

  useEffect(() => {
    if (!userId) {
      setStatus('idle');
      return;
    }
    setStatus('connecting');
    const socket: Socket<RealtimeServerEvents> = io({
      path: '/socket.io',
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });
    let hasConnectedBefore = false;

    const refreshOrders = () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
      if (isStaff) void queryClient.invalidateQueries({ queryKey: queryKeys.staff.all });
    };
    const recheckSession = () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.session });
    };

    socket.on('connect', () => {
      setStatus('connected');
      // After a dropped connection we may have missed events: refetch the source of truth.
      if (hasConnectedBefore) refreshOrders();
      hasConnectedBefore = true;
    });
    socket.on('disconnect', (reason) => {
      setStatus('disconnected');
      if (reason === 'io server disconnect') recheckSession();
    });
    socket.on('connect_error', (error) => {
      setStatus('disconnected');
      if (error.message === 'UNAUTHORIZED') recheckSession();
    });

    socket.on('order:updated', (event: OrderRealtimeEvent) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.detail(event.orderNumber) });
      refreshOrders();
      if (!isStaff) {
        const meta = ORDER_STATUS_META[event.status];
        toast(`${meta.customerTitle} · ${event.orderNumber}`, {
          description: meta.customerDescription,
        });
      }
    });

    socket.on('order:created', (event: OrderRealtimeEvent) => {
      if (!isStaff) return;
      refreshOrders();
      toast.success(`New order ${event.orderNumber}`, {
        description: 'It is waiting for confirmation.',
      });
    });

    socket.on('notification:created', () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      setStatus('idle');
    };
  }, [userId, isStaff, queryClient]);

  return null;
}

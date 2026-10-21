import { isTerminalStatus, ORDER_STATUS_META } from '@ember-olive/shared';
import { useQuery } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ErrorState, PageSkeleton } from '~/components/feedback/states';
import { Button } from '~/components/ui/button';
import { requireSession } from '~/features/auth/session';
import { CancelOrderDialog } from '~/features/orders/cancel-order-dialog';
import { OrderDelivery, OrderItems } from '~/features/orders/order-details';
import { OrderStatusBadge } from '~/features/orders/order-status-badge';
import { OrderTimeline } from '~/features/orders/order-timeline';
import { orderDetailQuery } from '~/features/orders/queries';
import { useRealtimeStatus } from '~/features/orders/realtime';
import { useReorder } from '~/features/orders/use-reorder';
import { formatDateTime, formatTime } from '~/lib/format';
import { cn } from '~/lib/utils';
import type { Route } from './+types/track-order';

export function meta({ params }: Route.MetaArgs) {
  return [{ title: `Track order ${params.orderId} · EMBER & OLIVE` }];
}

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  await requireSession(request);
  return null;
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
  return <PageSkeleton />;
}

function LiveIndicator({ active }: { active: boolean }) {
  const status = useRealtimeStatus();
  if (!active) return null;
  const live = status === 'connected';
  return (
    <p
      className="inline-flex items-center gap-2 text-xs font-semibold text-charcoal-600"
      role="status"
    >
      <span
        className={cn('size-2 rounded-full', live ? 'animate-pulse bg-olive-500' : 'bg-warning')}
        aria-hidden="true"
      />
      {live ? 'Live updates on' : 'Reconnecting… checking for updates every 15 seconds'}
    </p>
  );
}

export default function TrackOrderPage() {
  const { orderId = '' } = useParams();
  const realtime = useRealtimeStatus();
  const [cancelOpen, setCancelOpen] = useState(false);
  const reorder = useReorder();
  const {
    data: order,
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    ...orderDetailQuery(orderId),
    // Realtime events trigger refetches; if the socket is down, fall back to polling.
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (!status || isTerminalStatus(status)) return false;
      return realtime === 'connected' ? 60_000 : 15_000;
    },
  });

  if (isPending) return <PageSkeleton />;
  if (isError) {
    return (
      <div className="container-page py-16">
        <ErrorState
          title="We could not find that order"
          error={error}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const meta = ORDER_STATUS_META[order.status];
  const active = !isTerminalStatus(order.status);
  const canCancel = order.allowedTransitions.includes('CANCELLED');

  return (
    <div className="container-page space-y-10 py-12">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <p className="eyebrow text-ember-600">Order {order.orderNumber}</p>
            <OrderStatusBadge status={order.status} />
          </div>
          <AnimatePresence mode="wait">
            <motion.h1
              key={order.status}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.35 }}
              className="font-display text-display-lg"
            >
              {meta.customerTitle}
            </motion.h1>
          </AnimatePresence>
          {/* A persistent live region: the animated heading is replaced on every change. */}
          <p className="sr-only" role="status" aria-live="polite">
            {`Order status: ${meta.customerTitle}. ${meta.customerDescription}`}
          </p>
          <p className="max-w-xl text-charcoal-700">{meta.customerDescription}</p>
          <p className="text-sm text-charcoal-600">
            Placed {formatDateTime(order.placedAt)}
            {active && order.estimatedDeliveryAt ? (
              <> · Expected around {formatTime(order.estimatedDeliveryAt)}</>
            ) : null}
          </p>
          <LiveIndicator active={active} />
        </div>
        <div className="flex flex-wrap gap-3">
          {canCancel ? (
            <Button variant="outline" onClick={() => setCancelOpen(true)}>
              Cancel order
            </Button>
          ) : null}
          {!active ? (
            <Button variant="primary" onClick={() => reorder(order)}>
              <RotateCcw aria-hidden="true" /> Order again
            </Button>
          ) : null}
        </div>
      </header>

      <section
        aria-label="Order progress"
        className="rounded-2xl border border-sand-300 bg-paper p-6 sm:p-8"
      >
        <OrderTimeline order={order} />
      </section>

      <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
        <section
          aria-labelledby="items-heading"
          className="rounded-2xl border border-sand-300 bg-paper p-6 sm:p-8"
        >
          <h2 id="items-heading" className="mb-6 font-display text-display-sm">
            Items
          </h2>
          <OrderItems order={order} />
        </section>
        <section
          aria-labelledby="delivery-heading"
          className="h-fit rounded-2xl border border-sand-300 bg-paper p-6 sm:p-8"
        >
          <h2 id="delivery-heading" className="mb-6 font-display text-display-sm">
            Delivery &amp; payment
          </h2>
          <OrderDelivery order={order} />
          <p className="mt-8 text-sm text-charcoal-600">
            Need help? Call the restaurant (demo number) or{' '}
            <Link
              to="/account/orders"
              className="font-semibold text-ember-600 underline-offset-4 hover:underline"
            >
              see all your orders
            </Link>
            .
          </p>
        </section>
      </div>
      <CancelOrderDialog
        orderNumber={order.orderNumber}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
      />
    </div>
  );
}

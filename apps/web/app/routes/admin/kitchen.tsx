import {
  ACTIVE_ORDER_STATUSES,
  allowedTransitions,
  ORDER_STATUS_META,
  type OrderStatus,
} from '@ember-olive/shared';
import { useQuery } from '@tanstack/react-query';
import { Clock, MessageSquareText } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { ErrorState } from '~/components/feedback/states';
import { Skeleton } from '~/components/ui/skeleton';
import { AdminPageHeader } from '~/features/admin/admin-ui';
import { boardQuery, type BoardOrder } from '~/features/admin/api';
import { OrderActions } from '~/features/admin/order-actions';
import { OrderPanel } from '~/features/admin/order-panel';
import { useSession } from '~/features/auth/session';
import { useRealtimeStatus } from '~/features/orders/realtime';
import { useNow } from '~/hooks/use-now';
import { formatElapsed, money } from '~/lib/format';
import { cn } from '~/lib/utils';

export function meta() {
  return [{ title: 'Kitchen board · Operations · EMBER & OLIVE' }];
}

const COLUMN_TITLES: Record<OrderStatus, string> = {
  PLACED: 'New',
  CONFIRMED: 'Confirmed',
  PREPARING: 'On the fire',
  READY: 'Ready',
  OUT_FOR_DELIVERY: 'With rider',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

/** Minutes after which a ticket is flagged as waiting too long in its stage. */
const SLOW_AFTER: Partial<Record<OrderStatus, number>> = {
  PLACED: 5,
  CONFIRMED: 10,
  PREPARING: 25,
  READY: 10,
};

function Ticket({ order, now, onOpen }: { order: BoardOrder; now: number; onOpen: () => void }) {
  const { user } = useSession();
  const minutesInStage = (now - new Date(order.statusChangedAt).getTime()) / 60_000;
  const slow = minutesInStage > (SLOW_AFTER[order.status] ?? Infinity);
  const allowed = user ? allowedTransitions(order.status, { role: user.role, isOwner: false }) : [];
  return (
    <motion.li
      layout
      layoutId={order.orderNumber}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      className={cn(
        'space-y-3 rounded-xl border bg-paper p-4 shadow-hairline',
        slow ? 'border-warning/60' : 'border-sand-300',
        order.status === 'PLACED' && 'ring-2 ring-ember-400/40',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <button type="button" onClick={onOpen} className="text-left">
          <span className="block font-semibold whitespace-nowrap tabular-nums underline-offset-4 hover:underline">
            {order.orderNumber}
          </span>
          <span className="text-xs text-charcoal-600">{order.customerName}</span>
        </button>
        <span
          className={cn(
            'inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap tabular-nums',
            slow ? 'text-warning' : 'text-charcoal-600',
          )}
          title={`Placed ${formatElapsed(order.placedAt, now)} ago`}
        >
          <Clock className="size-3.5" aria-hidden="true" />
          {formatElapsed(order.statusChangedAt, now)}
          <span className="sr-only"> in this stage{slow ? ', waiting longer than usual' : ''}</span>
        </span>
      </div>
      <ul className="space-y-1.5 text-sm">
        {order.items.map((item, index) => (
          <li key={`${item.name}-${index}`}>
            <span className="font-semibold tabular-nums">{item.quantity}×</span> {item.name}
            {item.options.length ? (
              <span className="block pl-5 text-xs text-charcoal-600">
                {item.options.join(' · ')}
              </span>
            ) : null}
            {item.notes ? (
              <span className="block pl-5 text-xs text-ember-700 italic">“{item.notes}”</span>
            ) : null}
          </li>
        ))}
      </ul>
      {order.deliveryInstructions ? (
        <p className="flex items-start gap-1.5 rounded-lg bg-sand/60 px-2.5 py-1.5 text-xs text-charcoal-700">
          <MessageSquareText className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {order.deliveryInstructions}
        </p>
      ) : null}
      <div className="space-y-2 border-t border-sand-300 pt-3">
        <p className="flex justify-between text-sm">
          <span className="text-charcoal-600">Total</span>
          <span className="font-semibold tabular-nums">{money(order.totalMinor)}</span>
        </p>
        <OrderActions
          orderNumber={order.orderNumber}
          allowed={allowed}
          size="sm"
          stretch
          className="flex-nowrap"
        />
      </div>
    </motion.li>
  );
}

export default function KitchenBoardPage() {
  const realtime = useRealtimeStatus();
  const now = useNow(30_000);
  const [selected, setSelected] = useState<string | null>(null);
  const { data, isPending, isError, error, refetch } = useQuery({
    ...boardQuery,
    // Socket events trigger refetches; polling is the safety net when offline.
    refetchInterval: realtime === 'connected' ? 60_000 : 15_000,
  });

  return (
    <>
      <AdminPageHeader
        title="Kitchen board"
        description="Every active order, oldest first. Tickets turn amber when they wait longer than usual in a stage."
      />
      {isPending ? (
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
          {ACTIVE_ORDER_STATUSES.map((status) => (
            <Skeleton key={status} className="h-80" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-8 sm:px-8" data-lenis-prevent>
          <div className="grid w-max auto-cols-[min(85vw,17.5rem)] grid-flow-col gap-4">
            {ACTIVE_ORDER_STATUSES.map((status) => {
              const column = data.filter((order) => order.status === status);
              return (
                <section
                  key={status}
                  aria-labelledby={`col-${status}`}
                  className="flex min-h-64 flex-col rounded-2xl bg-sand/50 p-3"
                >
                  <h2
                    id={`col-${status}`}
                    className="mb-3 flex items-center justify-between px-1 text-sm font-semibold"
                  >
                    {COLUMN_TITLES[status]}
                    <span className="rounded-full bg-paper px-2 py-0.5 text-xs tabular-nums">
                      {column.length}
                    </span>
                  </h2>
                  <ul
                    className="flex flex-1 flex-col gap-3"
                    aria-label={`${ORDER_STATUS_META[status].label} orders`}
                  >
                    <AnimatePresence initial={false} mode="popLayout">
                      {column.map((order) => (
                        <Ticket
                          key={order.orderNumber}
                          order={order}
                          now={now}
                          onOpen={() => setSelected(order.orderNumber)}
                        />
                      ))}
                    </AnimatePresence>
                    {column.length === 0 ? (
                      <li className="rounded-xl border border-dashed border-sand-400 p-4 text-center text-xs text-charcoal-600">
                        Nothing here
                      </li>
                    ) : null}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}
      <OrderPanel orderNumber={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </>
  );
}

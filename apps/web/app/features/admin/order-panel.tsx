import { ORDER_STATUS_META } from '@ember-olive/shared';
import { useQuery } from '@tanstack/react-query';
import { ErrorState } from '~/components/feedback/states';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '~/components/ui/sheet';
import { Skeleton } from '~/components/ui/skeleton';
import { OrderDelivery, OrderItems } from '~/features/orders/order-details';
import { OrderStatusBadge } from '~/features/orders/order-status-badge';
import { formatDateTime, formatTime } from '~/lib/format';
import { staffOrderDetailQuery } from './api';
import { OrderActions } from './order-actions';

/** Slide-over with everything staff need about one order, plus its actions. */
export function OrderPanel({
  orderNumber,
  onOpenChange,
}: {
  orderNumber: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    data: order,
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    ...staffOrderDetailQuery(orderNumber ?? ''),
    enabled: Boolean(orderNumber),
  });

  return (
    <Sheet open={Boolean(orderNumber)} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="max-w-xl">
        <SheetHeader className="border-b border-sand-300 pr-16">
          <SheetTitle className="flex flex-wrap items-center gap-3">
            {orderNumber}
            {order ? <OrderStatusBadge status={order.status} /> : null}
          </SheetTitle>
          <SheetDescription>
            {order
              ? `Placed ${formatDateTime(order.placedAt)} by ${order.customer.fullName}`
              : 'Loading order…'}
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6" data-lenis-prevent>
          {isPending ? (
            <div className="space-y-4" aria-busy="true">
              <Skeleton className="h-10 w-48" />
              <Skeleton className="h-40" />
              <Skeleton className="h-32" />
            </div>
          ) : isError ? (
            <ErrorState error={error} onRetry={() => void refetch()} />
          ) : (
            <>
              <OrderActions orderNumber={order.orderNumber} allowed={order.allowedTransitions} />
              <section aria-labelledby="panel-items" className="space-y-4">
                <h3 id="panel-items" className="text-sm font-semibold">
                  Items
                </h3>
                <OrderItems order={order} />
              </section>
              <section aria-labelledby="panel-customer" className="space-y-4">
                <h3 id="panel-customer" className="text-sm font-semibold">
                  Customer &amp; delivery
                </h3>
                <p className="text-sm text-charcoal-700">
                  {order.customer.fullName} · {order.customer.email} · {order.customer.phone}
                </p>
                <OrderDelivery order={order} />
              </section>
              <section aria-labelledby="panel-history" className="space-y-3">
                <h3 id="panel-history" className="text-sm font-semibold">
                  History
                </h3>
                <ol className="space-y-3 border-l border-sand-400 pl-4">
                  {order.statusHistory.map((event) => (
                    <li key={event.id} className="text-sm">
                      <span className="font-semibold">
                        {ORDER_STATUS_META[event.toStatus].label}
                      </span>{' '}
                      <span className="text-charcoal-600">
                        at {formatTime(event.createdAt)}
                        {event.changedBy ? ` by ${event.changedBy.fullName}` : ''}
                      </span>
                      {event.note ? (
                        <p className="text-xs text-charcoal-700 italic">“{event.note}”</p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

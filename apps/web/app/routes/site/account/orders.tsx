import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Receipt } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { EmptyState, ErrorState } from '~/components/feedback/states';
import { Button } from '~/components/ui/button';
import { Pagination } from '~/components/ui/pagination';
import { Skeleton } from '~/components/ui/skeleton';
import { OrderStatusBadge } from '~/features/orders/order-status-badge';
import { myOrdersQuery } from '~/features/orders/queries';
import { formatDateTime, money } from '~/lib/format';
import { plural } from '~/lib/utils';

export function meta() {
  return [{ title: 'Your orders · EMBER & OLIVE' }];
}

export default function OrdersPage() {
  const [searchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get('page') ?? 1) || 1);
  const { data, isPending, isError, error, refetch } = useQuery(myOrdersQuery(page));

  if (isPending) {
    return (
      <div className="space-y-4" aria-busy="true">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-28" />
        ))}
      </div>
    );
  }
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data.data.length) {
    return (
      <EmptyState
        icon={<Receipt className="size-6" aria-hidden="true" />}
        title="No orders yet"
        description="When you place an order it will appear here, with live tracking."
        action={
          <Button asChild variant="ember">
            <Link to="/menu">Start an order</Link>
          </Button>
        }
      />
    );
  }

  return (
    <section aria-labelledby="orders-heading">
      <h2 id="orders-heading" className="sr-only">
        Order history
      </h2>
      {searchParams.get('denied') ? (
        <p
          role="status"
          className="mb-6 rounded-xl border border-[#ead6a8] bg-[#fbf3e1] px-4 py-3 text-sm text-warning"
        >
          The operations area is only available to restaurant staff.
        </p>
      ) : null}
      <ul className="space-y-4">
        {data.data.map((order) => (
          <li key={order.orderNumber}>
            <Link
              to={`/track-order/${order.orderNumber}`}
              className="group flex flex-col gap-4 rounded-2xl border border-sand-300 bg-paper p-5 transition-[border-color,box-shadow] hover:border-sand-500 hover:shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-6"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-display text-xl tabular-nums">{order.orderNumber}</span>
                  <OrderStatusBadge status={order.status} />
                </div>
                <p className="text-sm text-charcoal-600">
                  {formatDateTime(order.placedAt)} · {plural(order.itemCount, 'item')}
                </p>
                <p className="line-clamp-1 text-sm text-charcoal-800">
                  {order.itemsPreview.join(', ')}
                  {order.itemCount > order.itemsPreview.length ? '…' : ''}
                </p>
              </div>
              <div className="flex items-center justify-between gap-6 sm:justify-end">
                <span className="font-display text-xl tabular-nums">{money(order.totalMinor)}</span>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-ember-600">
                  {['DELIVERED', 'CANCELLED'].includes(order.status) ? 'View' : 'Track'}
                  <ArrowRight
                    className="size-4 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <Pagination
        className="mt-10"
        page={data.meta.page}
        totalPages={data.meta.totalPages}
        hrefFor={(target) => `?page=${target}`}
        label="Order history pages"
      />
    </section>
  );
}

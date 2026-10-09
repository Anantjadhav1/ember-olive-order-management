import { ORDER_STATUS_META, ORDER_STATUSES } from '@ember-olive/shared';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { EmptyState, ErrorState } from '~/components/feedback/states';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Pagination } from '~/components/ui/pagination';
import { Skeleton } from '~/components/ui/skeleton';
import { AdminPageHeader } from '~/features/admin/admin-ui';
import { staffOrdersQuery } from '~/features/admin/api';
import { OrderPanel } from '~/features/admin/order-panel';
import { OrderStatusBadge } from '~/features/orders/order-status-badge';
import { useDebouncedValue } from '~/hooks/use-debounced-value';
import { formatDateTime, money } from '~/lib/format';
import { cn } from '~/lib/utils';

export function meta() {
  return [{ title: 'Orders · Operations · EMBER & OLIVE' }];
}

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  ...ORDER_STATUSES.map((status) => ({ value: status, label: ORDER_STATUS_META[status].label })),
];

export default function AdminOrdersPage() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(
    () => ({
      status: params.get('status') ?? '',
      search: params.get('search') ?? '',
      from: params.get('from') ?? '',
      to: params.get('to') ?? '',
      page: Math.max(1, Number(params.get('page') ?? 1) || 1),
    }),
    [params],
  );
  const [searchText, setSearchText] = useState(filters.search);
  const debouncedSearch = useDebouncedValue(searchText.trim().toUpperCase(), 350);
  const [selected, setSelected] = useState<string | null>(null);
  const lastSearch = useRef(filters.search);

  const update = useCallback(
    (changes: Partial<typeof filters>) => {
      const next = { ...filters, ...changes, page: changes.page ?? 1 };
      const search = new URLSearchParams();
      for (const [key, value] of Object.entries(next)) {
        if (value && !(key === 'page' && value === 1)) search.set(key, String(value));
      }
      setParams(search, { replace: true, preventScrollReset: true });
    },
    [filters, setParams],
  );

  // Push the debounced search text into the URL (the ref guard stops re-runs looping).
  useEffect(() => {
    if (debouncedSearch === lastSearch.current) return;
    lastSearch.current = debouncedSearch;
    update({ search: debouncedSearch });
  }, [debouncedSearch, update]);

  const { data, isPending, isError, error, refetch, isPlaceholderData } = useQuery(
    staffOrdersQuery({
      status: filters.status || undefined,
      search: filters.search || undefined,
      from: filters.from || undefined,
      to: filters.to || undefined,
      page: filters.page,
    }),
  );

  const hrefFor = (page: number) => {
    const search = new URLSearchParams(params);
    search.set('page', String(page));
    return `?${search}`;
  };

  return (
    <>
      <AdminPageHeader
        title="Orders"
        description="Search, filter and manage every order. Select an order to see its details."
      />

      <div className="mb-6 space-y-4 rounded-2xl border border-sand-300 bg-paper p-4">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
          {STATUS_FILTERS.map((option) => (
            <button
              key={option.value || 'all'}
              type="button"
              aria-pressed={filters.status === option.value}
              onClick={() => update({ status: option.value })}
              className={cn(
                'h-9 rounded-full px-3.5 text-sm font-semibold transition-colors',
                filters.status === option.value
                  ? 'bg-charcoal-950 text-ivory'
                  : 'text-charcoal-700 hover:bg-sand',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="relative w-full sm:w-64">
            <Label htmlFor="order-search" className="sr-only">
              Search by order number, name or phone
            </Label>
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-charcoal-500"
              aria-hidden="true"
            />
            <Input
              id="order-search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value.slice(0, 20))}
              placeholder="EO-… / name / phone"
              className="h-10 pl-11"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="order-from" className="text-xs">
              From
            </Label>
            <Input
              id="order-from"
              type="date"
              value={filters.from}
              onChange={(event) => update({ from: event.target.value })}
              className="h-10"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="order-to" className="text-xs">
              To
            </Label>
            <Input
              id="order-to"
              type="date"
              value={filters.to}
              onChange={(event) => update({ to: event.target.value })}
              className="h-10"
            />
          </div>
          {filters.status || filters.search || filters.from || filters.to ? (
            <Button
              variant="link"
              size="sm"
              onClick={() => {
                setSearchText('');
                lastSearch.current = '';
                setParams(new URLSearchParams(), { replace: true });
              }}
            >
              Clear filters
            </Button>
          ) : null}
        </div>
      </div>

      {isPending ? (
        <Skeleton className="h-96" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : data.data.length === 0 ? (
        <EmptyState
          title="No orders match these filters"
          description="Try another status or widen the dates."
        />
      ) : (
        <div className={cn('transition-opacity', isPlaceholderData && 'opacity-60')}>
          {/* Desktop: table */}
          <div className="hidden overflow-hidden rounded-2xl border border-sand-300 bg-paper md:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Orders ({data.meta.total} matching)</caption>
              <thead className="border-b border-sand-300 bg-sand/50 text-xs text-charcoal-600">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Order
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Customer
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Items
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Placed
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((order) => (
                  <tr
                    key={order.orderNumber}
                    className="border-b border-sand-300 last:border-0 hover:bg-ivory"
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelected(order.orderNumber)}
                        className="font-semibold text-charcoal-950 tabular-nums underline-offset-4 hover:underline"
                      >
                        {order.orderNumber}
                      </button>
                    </td>
                    <td className="px-4 py-3">{order.customerName}</td>
                    <td
                      className="max-w-64 truncate px-4 py-3 text-charcoal-700"
                      title={order.itemsPreview.join(', ')}
                    >
                      {order.itemCount} · {order.itemsPreview.join(', ')}
                    </td>
                    <td className="px-4 py-3 text-charcoal-700">
                      {formatDateTime(order.placedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {money(order.totalMinor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile: cards */}
          <ul className="space-y-3 md:hidden">
            {data.data.map((order) => (
              <li key={order.orderNumber}>
                <button
                  type="button"
                  onClick={() => setSelected(order.orderNumber)}
                  className="w-full space-y-2 rounded-2xl border border-sand-300 bg-paper p-4 text-left"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold tabular-nums">{order.orderNumber}</span>
                    <OrderStatusBadge status={order.status} />
                  </span>
                  <span className="block text-sm text-charcoal-700">
                    {order.customerName} · {formatDateTime(order.placedAt)}
                  </span>
                  <span className="flex justify-between text-sm">
                    <span className="truncate text-charcoal-600">
                      {order.itemsPreview.join(', ')}
                    </span>
                    <span className="font-semibold tabular-nums">{money(order.totalMinor)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Pagination
            className="mt-8"
            page={data.meta.page}
            totalPages={data.meta.totalPages}
            hrefFor={hrefFor}
            label="Order pages"
          />
        </div>
      )}
      <OrderPanel orderNumber={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </>
  );
}

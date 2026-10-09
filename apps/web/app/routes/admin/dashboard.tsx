import {
  DASHBOARD_RANGES,
  ORDER_FLOW,
  ORDER_STATUS_META,
  type DashboardRange,
} from '@ember-olive/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorState } from '~/components/feedback/states';
import { Skeleton } from '~/components/ui/skeleton';
import { AdminPageHeader, Panel } from '~/features/admin/admin-ui';
import { dashboardQuery } from '~/features/admin/api';
import { BarList, ChartTable, ColumnChart, StatTile } from '~/features/admin/charts';
import { useSession } from '~/features/auth/session';
import { formatRelativeTime, money } from '~/lib/format';
import { cn } from '~/lib/utils';

export function meta() {
  return [{ title: 'Dashboard · Operations · EMBER & OLIVE' }];
}

const RANGE_LABELS: Record<DashboardRange, string> = {
  today: 'Today',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
};

const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });
const longDate = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const asDate = (date: string) => new Date(`${date}T12:00:00`);

function greeting(now = new Date()) {
  const hour = now.getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

export default function DashboardPage() {
  const { user, isAdmin } = useSession();
  const [range, setRange] = useState<DashboardRange>('7d');
  const { data, isPending, isError, error, refetch, isFetching, isPlaceholderData } = useQuery(
    dashboardQuery(range),
  );

  return (
    <>
      <AdminPageHeader
        title={`${greeting()}, ${user?.fullName.split(' ')[0] ?? 'team'}`}
        description="Every figure below is calculated live from the order database."
      />

      {/* One filter row, above everything it scopes. */}
      <div
        role="radiogroup"
        aria-label="Date range"
        className="mb-6 inline-flex rounded-full border border-sand-400 bg-paper p-1"
      >
        {DASHBOARD_RANGES.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={range === option}
            onClick={() => setRange(option)}
            className={cn(
              'h-9 rounded-full px-4 text-sm font-semibold transition-colors',
              range === option ? 'bg-charcoal-950 text-ivory' : 'text-charcoal-700 hover:bg-sand',
            )}
          >
            {RANGE_LABELS[option]}
          </button>
        ))}
      </div>

      {isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <div
          className={cn(
            'space-y-6 transition-opacity',
            isFetching && isPlaceholderData && 'opacity-60',
          )}
        >
          <section aria-labelledby="now-heading">
            <h2
              id="now-heading"
              className="mb-3 text-xs font-bold tracking-[0.15em] text-charcoal-600 uppercase"
            >
              Right now
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatTile
                label="Orders today"
                value={data.kpis.ordersToday.toLocaleString('en-IN')}
              />
              <StatTile
                label="Awaiting confirmation"
                value={data.kpis.awaitingConfirmation}
                hint={
                  data.kpis.awaitingConfirmation ? (
                    <Link
                      to="/admin/kitchen"
                      className="inline-flex items-center gap-1 font-semibold text-ember-700 hover:underline"
                    >
                      Open the kitchen board <ArrowRight className="size-3" aria-hidden="true" />
                    </Link>
                  ) : (
                    'All caught up'
                  )
                }
                className={data.kpis.awaitingConfirmation ? 'border-ember-200' : undefined}
              />
              <StatTile
                label="In the kitchen"
                value={data.kpis.inKitchen}
                hint="Confirmed, preparing or ready"
              />
              <StatTile label="Out for delivery" value={data.kpis.outForDelivery} />
            </div>
          </section>

          <section aria-labelledby="period-heading">
            <h2
              id="period-heading"
              className="mb-3 text-xs font-bold tracking-[0.15em] text-charcoal-600 uppercase"
            >
              {RANGE_LABELS[range]}
            </h2>
            <div
              className={cn(
                'grid gap-4 sm:grid-cols-2',
                isAdmin ? 'xl:grid-cols-5' : 'xl:grid-cols-3',
              )}
            >
              <StatTile label="Orders" value={data.kpis.ordersInRange.toLocaleString('en-IN')} />
              <StatTile
                label="Delivered"
                value={data.kpis.completedInRange.toLocaleString('en-IN')}
              />
              <StatTile
                label="Cancelled"
                value={data.kpis.cancelledInRange.toLocaleString('en-IN')}
              />
              {isAdmin && data.kpis.revenueInRangeMinor !== null ? (
                <>
                  <StatTile
                    label="Revenue (delivered orders)"
                    value={money(data.kpis.revenueInRangeMinor)}
                  />
                  <StatTile
                    label="Average order value"
                    value={money(data.kpis.averageOrderValueMinor ?? 0)}
                  />
                </>
              ) : null}
            </div>
          </section>

          <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
            <Panel
              title="Orders per day"
              description={
                range === 'today' ? undefined : `${RANGE_LABELS[range]}, by restaurant day`
              }
            >
              {range === 'today' ? (
                <p className="py-10 text-center text-sm text-charcoal-600">
                  {data.kpis.ordersToday} orders so far today. Choose 7 or 30 days to see the trend.
                </p>
              ) : (
                <>
                  <ColumnChart
                    unit="orders"
                    formatValue={(value) => value.toLocaleString('en-IN')}
                    data={data.ordersByDay.map((day) => ({
                      key: day.date,
                      label: longDate.format(asDate(day.date)),
                      axisLabel:
                        range === '7d'
                          ? weekday.format(asDate(day.date))
                          : shortDate.format(asDate(day.date)),
                      value: day.orders,
                    }))}
                  />
                  <ChartTable
                    caption="Orders per day"
                    columns={['Day', isAdmin ? 'Orders · revenue' : 'Orders']}
                    rows={data.ordersByDay.map((day) => [
                      longDate.format(asDate(day.date)),
                      day.revenueMinor === null
                        ? String(day.orders)
                        : `${day.orders} · ${money(day.revenueMinor)}`,
                    ])}
                  />
                </>
              )}
            </Panel>
            <Panel title="Orders by status" description={RANGE_LABELS[range]}>
              <BarList
                data={[...ORDER_FLOW, 'CANCELLED' as const].map((status) => ({
                  key: status,
                  label: ORDER_STATUS_META[status].label,
                  value:
                    data.statusDistribution.find((entry) => entry.status === status)?.count ?? 0,
                }))}
              />
            </Panel>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Panel
              title="Most ordered dishes"
              description={`Portions sold, ${RANGE_LABELS[range].toLowerCase()}`}
            >
              <BarList
                data={data.popularDishes.map((dish) => ({
                  key: `${dish.menuItemId}-${dish.name}`,
                  label: dish.name,
                  value: dish.quantity,
                }))}
              />
            </Panel>
            <Panel
              title="Recent activity"
              actions={
                <Link
                  to="/admin/orders"
                  className="text-xs font-semibold text-ember-700 hover:underline"
                >
                  All orders
                </Link>
              }
            >
              <ol className="space-y-3">
                {data.recentActivity.map((event) => (
                  <li
                    key={`${event.orderNumber}-${event.createdAt}-${event.toStatus}`}
                    className="flex items-start justify-between gap-3 text-sm"
                  >
                    <span>
                      <span className="font-semibold tabular-nums">{event.orderNumber}</span>{' '}
                      <span className="text-charcoal-700">
                        {event.fromStatus
                          ? `moved to ${ORDER_STATUS_META[event.toStatus].label.toLowerCase()}`
                          : 'was placed'}
                        {event.actorName ? ` by ${event.actorName}` : ''}
                      </span>
                    </span>
                    <time dateTime={event.createdAt} className="shrink-0 text-xs text-charcoal-500">
                      {formatRelativeTime(event.createdAt)}
                    </time>
                  </li>
                ))}
              </ol>
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}

import type { QuoteDto } from '@ember-olive/shared';
import { Truck } from 'lucide-react';
import { motion } from 'motion/react';
import { Skeleton } from '~/components/ui/skeleton';
import { money } from '~/lib/format';
import { cn } from '~/lib/utils';

interface OrderSummaryProps {
  quote: QuoteDto | undefined;
  isLoading?: boolean;
  /** Free-delivery threshold, used to draw the progress meter. */
  freeDeliveryThresholdMinor?: number | null;
  /** Tax rate in basis points, from the API's public config (500 = 5%). */
  taxRateBps?: number;
  className?: string;
  compact?: boolean;
}

export function OrderSummary({
  quote,
  isLoading,
  freeDeliveryThresholdMinor,
  className,
  compact = false,
  taxRateBps,
}: OrderSummaryProps) {
  if (!quote) {
    return isLoading ? (
      <div className={cn('space-y-3', className)} aria-busy="true">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-6 w-2/3" />
      </div>
    ) : null;
  }
  const { totals } = quote;
  const threshold = freeDeliveryThresholdMinor ?? null;
  const progress = threshold ? Math.min(1, totals.subtotalMinor / threshold) : 1;

  return (
    <div className={cn('space-y-4', className)}>
      {threshold && !compact ? (
        <div className="rounded-xl bg-sand/70 p-4">
          <p
            className="flex items-center gap-2 text-sm font-medium text-charcoal-800"
            aria-live="polite"
          >
            <Truck className="size-4 text-olive-500" aria-hidden="true" />
            {totals.amountToFreeDeliveryMinor > 0 ? (
              <>Add {money(totals.amountToFreeDeliveryMinor)} more for free delivery</>
            ) : (
              <>You have unlocked free delivery</>
            )}
          </p>
          <div
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-sand-400/60"
            aria-hidden="true"
          >
            <motion.div
              className="h-full rounded-full bg-olive-500"
              initial={false}
              animate={{ width: `${progress * 100}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            />
          </div>
        </div>
      ) : null}

      <dl className="space-y-2.5 text-sm">
        <div className="flex justify-between">
          <dt className="text-charcoal-600">Subtotal</dt>
          <dd className="font-semibold tabular-nums">{money(totals.subtotalMinor)}</dd>
        </div>
        {totals.discountMinor > 0 ? (
          <div className="flex justify-between text-olive-600">
            <dt>Discount{quote.promo ? ` (${quote.promo.code})` : ''}</dt>
            <dd className="font-semibold tabular-nums">−{money(totals.discountMinor)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between">
          <dt className="text-charcoal-600">
            GST{taxRateBps !== undefined ? ` (${taxRateBps / 100}%)` : ''}
          </dt>
          <dd className="tabular-nums">{money(totals.taxMinor)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-charcoal-600">Delivery</dt>
          <dd className="tabular-nums">
            {totals.deliveryFeeMinor === 0 ? 'Free' : money(totals.deliveryFeeMinor)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between border-t border-sand-300 pt-3">
          <dt className="font-semibold">Total</dt>
          <dd className="font-display text-2xl tabular-nums" data-testid="order-total">
            {money(totals.totalMinor)}
          </dd>
        </div>
      </dl>
      {!totals.meetsMinimum ? (
        <p
          className="rounded-xl border border-[#ead6a8] bg-[#fbf3e1] px-4 py-3 text-sm text-warning"
          role="status"
        >
          Add {money(totals.amountToMinimumMinor)} more to reach the minimum order.
        </p>
      ) : null}
    </div>
  );
}

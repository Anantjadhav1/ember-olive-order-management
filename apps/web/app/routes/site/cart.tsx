import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router';
import { EmptyState, ErrorState } from '~/components/feedback/states';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { CartLineItem } from '~/features/cart/cart-line-item';
import { OrderSummary } from '~/features/cart/order-summary';
import { PromoCodeForm } from '~/features/cart/promo-code-form';
import { useCartQuote } from '~/features/cart/use-cart-quote';
import { publicConfigQuery } from '~/features/menu/queries';
import { plural } from '~/lib/utils';
import { useAppDispatch, useAppSelector } from '~/store';
import {
  removeLines,
  selectCartCount,
  selectCartHydrated,
  selectCartLines,
} from '~/store/cart-slice';

export function meta() {
  return [{ title: 'Your cart · EMBER & OLIVE' }];
}

export default function CartPage() {
  const dispatch = useAppDispatch();
  const hydrated = useAppSelector(selectCartHydrated);
  const lines = useAppSelector(selectCartLines);
  const count = useAppSelector(selectCartCount);
  const { quote, isPending, isError, error, refetch, isStale } = useCartQuote();
  const { data: config } = useQuery(publicConfigQuery());

  const blockedLineIds = (quote?.issues ?? [])
    .map((issue) => lines[issue.lineIndex]?.lineId)
    .filter((id): id is string => Boolean(id));

  if (!hydrated) {
    return (
      <div className="container-page grid gap-10 py-12 lg:grid-cols-[1fr_24rem]" aria-busy="true">
        <div className="space-y-4">
          <Skeleton className="h-12 w-60" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (!lines.length) {
    return (
      <div className="container-page py-section">
        <EmptyState
          icon={<ShoppingBag className="size-6" aria-hidden="true" />}
          title="Your cart is empty"
          description="The fire is lit and the dough is proofed. Find something you love on the menu."
          action={
            <Button asChild variant="ember" size="lg">
              <Link to="/menu">Browse the menu</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="container-page py-12">
      <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-ember-600">Your order</p>
          <h1 className="mt-3 font-display text-display-lg">Your cart</h1>
        </div>
        <p className="text-charcoal-600">{plural(count, 'item')}</p>
      </header>

      <div className="grid items-start gap-10 lg:grid-cols-[1fr_24rem]">
        <section aria-labelledby="cart-items-heading" className="space-y-6">
          <h2 id="cart-items-heading" className="sr-only">
            Items
          </h2>
          {quote && quote.issues.length ? (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-2xl border border-[#f0c4c0] bg-[#fdf5f4] p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="flex items-start gap-2 text-sm font-medium text-destructive">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                Some items can’t be ordered right now. Remove them to continue.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => dispatch(removeLines(blockedLineIds))}
              >
                Remove unavailable items
              </Button>
            </div>
          ) : null}
          <ul className="divide-y divide-sand-300 rounded-2xl border border-sand-300 bg-paper px-5 sm:px-7">
            <AnimatePresence initial={false}>
              {lines.map((line, index) => (
                <motion.li
                  key={line.lineId}
                  layout
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25 }}
                  className="py-6"
                >
                  <CartLineItem
                    line={line}
                    size="md"
                    quoteLine={quote?.lines[index]}
                    issues={quote?.issues.filter((issue) => issue.lineIndex === index)}
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <Button asChild variant="link">
            <Link to="/menu">← Keep browsing</Link>
          </Button>
        </section>

        <aside
          aria-labelledby="summary-heading"
          className="space-y-6 rounded-2xl border border-sand-300 bg-paper p-6 lg:sticky lg:top-28"
        >
          <h2 id="summary-heading" className="font-display text-display-sm">
            Summary
          </h2>
          <PromoCodeForm quote={quote} />
          {isError ? (
            <ErrorState
              error={error}
              title="Pricing is unavailable"
              onRetry={() => void refetch()}
            />
          ) : (
            <OrderSummary
              quote={quote}
              isLoading={isPending}
              freeDeliveryThresholdMinor={config?.freeDeliveryThresholdMinor}
              taxRateBps={config?.taxRateBps}
            />
          )}
          <Button
            asChild={Boolean(quote?.canCheckout) && !isStale}
            variant="ember"
            size="lg"
            className="w-full"
            disabled={!quote?.canCheckout || isStale}
          >
            {quote?.canCheckout && !isStale ? (
              <Link to="/checkout">
                Continue to checkout <ArrowRight aria-hidden="true" />
              </Link>
            ) : (
              <span>{isStale ? 'Updating prices…' : 'Continue to checkout'}</span>
            )}
          </Button>
          <p className="text-center text-xs text-charcoal-600">
            Prices are confirmed by the restaurant at checkout. Payment is collected on delivery.
          </p>
        </aside>
      </div>
    </div>
  );
}

import type { ApiData, CartQuoteInput, QuoteDto } from '@ember-olive/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { useDebouncedValue } from '~/hooks/use-debounced-value';
import { apiRequest } from '~/lib/api/client';
import { queryKeys } from '~/lib/api/query-keys';
import { useAppDispatch, useAppSelector } from '~/store';
import {
  selectCartHydrated,
  selectCartLines,
  selectPromoCode,
  syncLinePrices,
  type CartLine,
} from '~/store/cart-slice';

export function toQuoteInput(lines: CartLine[], promoCode: string | null): CartQuoteInput {
  return {
    items: lines.map((line) => ({
      menuItemId: line.menuItemId,
      quantity: line.quantity,
      optionIds: line.options.map((option) => option.id),
      specialInstructions: line.specialInstructions,
    })),
    promoCode: promoCode ?? undefined,
  };
}

/**
 * Server-verified pricing for the current cart. The API recalculates every line from
 * current menu prices, flags unavailable dishes/options and applies promo codes. The
 * result is server state (TanStack Query); the cart lines themselves stay in Redux.
 */
export function useCartQuote() {
  const dispatch = useAppDispatch();
  const lines = useAppSelector(selectCartLines);
  const promoCode = useAppSelector(selectPromoCode);
  const hydrated = useAppSelector(selectCartHydrated);
  const input = useMemo(() => toQuoteInput(lines, promoCode), [lines, promoCode]);
  const debouncedInput = useDebouncedValue(input, 250);

  const query = useQuery({
    queryKey: queryKeys.quote(debouncedInput),
    queryFn: async ({ signal }) =>
      (
        await apiRequest<ApiData<QuoteDto>>('/cart/quote', {
          method: 'POST',
          json: debouncedInput,
          signal,
        })
      ).data,
    enabled: hydrated && debouncedInput.items.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });

  // Keep the cart's price snapshots in line with what the server reports.
  const quote = query.data;
  useEffect(() => {
    if (!quote || quote.lines.length !== lines.length) return;
    const updates = quote.lines
      .map((quoteLine) => {
        const line = lines[quoteLine.lineIndex];
        if (!line || !quoteLine.isAvailable) return null;
        if (
          line.unitPriceMinor === quoteLine.unitPriceMinor &&
          line.basePriceMinor === quoteLine.basePriceMinor
        ) {
          return null;
        }
        return {
          lineId: line.lineId,
          unitPriceMinor: quoteLine.unitPriceMinor,
          basePriceMinor: quoteLine.basePriceMinor,
        };
      })
      .filter((update) => update !== null);
    if (updates.length) dispatch(syncLinePrices(updates));
  }, [quote, lines, dispatch]);

  const isStale = query.isFetching || input !== debouncedInput;
  return { ...query, quote: lines.length ? quote : undefined, isStale };
}

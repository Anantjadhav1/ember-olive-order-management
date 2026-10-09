import type { QuoteDto } from '@ember-olive/shared';
import { Tag, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { money } from '~/lib/format';
import { useAppDispatch, useAppSelector } from '~/store';
import { selectPromoCode, setPromoCode } from '~/store/cart-slice';

/** Promo codes are validated and applied by the API's quote; this only stores the code. */
export function PromoCodeForm({ quote }: { quote: QuoteDto | undefined }) {
  const dispatch = useAppDispatch();
  const promoCode = useAppSelector(selectPromoCode);
  const [value, setValue] = useState('');

  if (promoCode) {
    const applied = quote?.promo?.code === promoCode;
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-sand-500 px-4 py-3">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <Tag className="size-4 text-olive-500" aria-hidden="true" />
            {promoCode}
            {applied && quote?.promo ? (
              <span className="font-normal text-olive-600">
                −{money(quote.promo.discountMinor)}
              </span>
            ) : null}
          </span>
          <button
            type="button"
            onClick={() => dispatch(setPromoCode(null))}
            className="inline-flex size-8 items-center justify-center rounded-full text-charcoal-600 hover:bg-sand"
            aria-label={`Remove promo code ${promoCode}`}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        {quote?.promoError ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {quote.promoError}
          </p>
        ) : applied && quote?.promo?.description ? (
          <p className="text-xs text-charcoal-600">{quote.promo.description}</p>
        ) : null}
      </div>
    );
  }

  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const code = value.trim().toUpperCase();
        if (code) dispatch(setPromoCode(code));
        setValue('');
      }}
    >
      <label htmlFor="promo-code" className="sr-only">
        Promo code
      </label>
      <Input
        id="promo-code"
        value={value}
        onChange={(event) => setValue(event.target.value.replace(/[^a-z0-9_-]/gi, '').slice(0, 32))}
        placeholder="Promo code"
        className="h-11 uppercase placeholder:normal-case"
        autoComplete="off"
      />
      <Button type="submit" variant="outline" disabled={!value.trim()}>
        Apply
      </Button>
    </form>
  );
}

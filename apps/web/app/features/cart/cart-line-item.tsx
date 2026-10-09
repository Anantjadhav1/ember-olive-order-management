import type { QuoteIssue, QuoteLineDto } from '@ember-olive/shared';
import { AlertCircle } from 'lucide-react';
import { Link } from 'react-router';
import { QuantityStepper } from '~/components/ui/quantity-stepper';
import { money } from '~/lib/format';
import { dishImage } from '~/lib/media';
import { cn } from '~/lib/utils';
import { useAppDispatch } from '~/store';
import { removeLine, setQuantity, type CartLine } from '~/store/cart-slice';

interface CartLineItemProps {
  line: CartLine;
  quoteLine?: QuoteLineDto;
  issues?: QuoteIssue[];
  onNavigate?: () => void;
  size?: 'sm' | 'md';
}

export function CartLineItem({
  line,
  quoteLine,
  issues = [],
  onNavigate,
  size = 'sm',
}: CartLineItemProps) {
  const dispatch = useAppDispatch();
  const image = dishImage(line.imageUrl, '6rem');
  const lineTotal = quoteLine?.lineTotalMinor ?? line.unitPriceMinor * line.quantity;
  const blocked = issues.length > 0;

  return (
    <div className={cn('flex gap-4', blocked && 'opacity-90')}>
      <Link
        to={`/menu/${line.slug}`}
        onClick={onNavigate}
        className={cn(
          'shrink-0 overflow-hidden rounded-xl bg-sand',
          size === 'sm' ? 'size-20' : 'size-24 sm:size-28',
        )}
        tabIndex={-1}
        aria-hidden="true"
      >
        {image ? (
          <img
            src={image.src}
            srcSet={image.srcSet}
            sizes="7rem"
            alt=""
            className={cn('size-full object-cover', blocked && 'grayscale')}
          />
        ) : null}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start justify-between gap-3">
          <Link
            to={`/menu/${line.slug}`}
            onClick={onNavigate}
            className={cn(
              'font-display leading-tight hover:text-ember-600',
              size === 'sm' ? 'text-lg' : 'text-xl',
            )}
          >
            {line.name}
          </Link>
          <span className="shrink-0 font-semibold tabular-nums">{money(lineTotal)}</span>
        </div>
        {line.options.length ? (
          <p className="text-xs leading-relaxed text-charcoal-600">
            {line.options.map((option) => option.name).join(' · ')}
          </p>
        ) : null}
        {line.specialInstructions ? (
          <p className="text-xs text-charcoal-500 italic">“{line.specialInstructions}”</p>
        ) : null}
        {issues.map((issue) => (
          <p
            key={issue.code}
            className="flex items-start gap-1.5 text-xs font-semibold text-destructive"
            role="alert"
          >
            <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            {issue.message}
          </p>
        ))}
        <div className="mt-1 flex items-center justify-between gap-3">
          <QuantityStepper
            size="sm"
            value={line.quantity}
            allowRemove
            label={line.name}
            onChange={(quantity) => dispatch(setQuantity({ lineId: line.lineId, quantity }))}
          />
          <button
            type="button"
            onClick={() => dispatch(removeLine(line.lineId))}
            className="text-xs font-semibold text-charcoal-600 underline-offset-4 hover:text-destructive hover:underline"
          >
            Remove<span className="sr-only"> {line.name}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

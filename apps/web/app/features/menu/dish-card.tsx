import type { MenuItemSummaryDto } from '@ember-olive/shared';
import { ChefHat } from 'lucide-react';
import type * as React from 'react';
import { Link } from 'react-router';
import { useViewTransitionTarget } from '~/hooks/use-view-transition-target';
import { money } from '~/lib/format';
import { dishImage } from '~/lib/media';
import { cn } from '~/lib/utils';
import { DietaryTags, VegMark } from './dietary';

interface DishCardProps {
  item: MenuItemSummaryDto;
  /** Action area (e.g. an add-to-cart button) rendered next to the price. */
  action?: React.ReactNode;
  variant?: 'default' | 'feature';
  index?: number;
  sizes?: string;
  priority?: boolean;
  className?: string;
}

export function DishCard({
  item,
  action,
  variant = 'default',
  index,
  sizes,
  priority = false,
  className,
}: DishCardProps) {
  const image = dishImage(item.imageUrl, sizes);
  const href = `/menu/${item.slug}`;
  const soldOut = !item.isAvailable;
  // Only the card being opened carries the shared name, so its photo morphs into the page.
  const opening = useViewTransitionTarget(href);

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border border-sand-300 bg-paper',
        variant === 'feature' && 'lg:flex-row',
        'transition-[box-shadow,transform,border-color] duration-500 ease-out-expo hover:-translate-y-1 hover:border-sand-400 hover:shadow-lift',
        className,
      )}
      data-testid="dish-card"
    >
      <div
        className={cn(
          'relative overflow-hidden bg-sand',
          'aspect-[4/3]',
          variant === 'feature' && 'lg:w-[58%] lg:shrink-0 lg:self-center',
        )}
        style={opening ? { viewTransitionName: 'dish-photo' } : undefined}
      >
        {image ? (
          <img
            src={image.src}
            srcSet={image.srcSet}
            sizes={image.sizes}
            alt={item.imageAlt ?? item.name}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            width={1100}
            height={825}
            className={cn(
              'absolute inset-0 size-full object-cover transition-transform duration-[1200ms] ease-out-expo group-hover:scale-[1.06]',
              soldOut && 'grayscale-[0.7]',
            )}
          />
        ) : null}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          {typeof index === 'number' ? (
            <span className="rounded-full bg-charcoal-950/70 px-2.5 py-1 font-display text-sm text-ivory tabular-nums backdrop-blur-sm">
              {String(index + 1).padStart(2, '0')}
            </span>
          ) : (
            <span />
          )}
          <div className="flex flex-col items-end gap-1.5">
            {item.isChefSpecial ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-ivory/95 px-2.5 py-1 text-[0.7rem] font-bold text-charcoal-950">
                <ChefHat className="size-3.5 text-ember-600" aria-hidden="true" /> Chef recommends
              </span>
            ) : null}
            {soldOut ? (
              <span className="rounded-full bg-charcoal-950 px-2.5 py-1 text-[0.7rem] font-bold text-ivory">
                Sold out today
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div
        className={cn(
          'flex flex-1 flex-col gap-3 p-5',
          variant === 'feature' && 'lg:justify-center lg:gap-4 lg:p-10',
        )}
      >
        <div className="flex items-center gap-2">
          <VegMark vegetarian={item.isVegetarian} />
          <span className="eyebrow text-[0.65rem] text-charcoal-600">{item.category.name}</span>
        </div>
        <h3
          className={cn(
            'font-display leading-tight text-balance',
            variant === 'feature' ? 'text-display-md' : 'text-[1.4rem]',
          )}
        >
          <Link
            to={href}
            prefetch="intent"
            viewTransition
            className="rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-ring"
          >
            {item.name}
          </Link>
        </h3>
        <p
          className={cn(
            'text-sm leading-relaxed text-charcoal-600',
            variant === 'feature' ? 'lg:text-base' : 'line-clamp-2',
          )}
        >
          {item.shortDescription}
        </p>
        <DietaryTags
          isVegetarian={item.isVegetarian}
          isVegan={item.isVegan}
          isGlutenFree={item.isGlutenFree}
          spiceLevel={item.spiceLevel}
        />
        <div
          className={cn(
            'mt-auto flex items-center justify-between gap-3 pt-2',
            variant === 'feature' && 'lg:mt-4',
          )}
        >
          <p className="font-display text-xl tabular-nums">
            <span className="sr-only">Price </span>
            {money(item.priceMinor)}
            {item.hasOptions ? (
              <span className="ml-1.5 font-sans text-xs font-semibold text-charcoal-500">
                + options
              </span>
            ) : null}
          </p>
          {/* Sits above the stretched link so the button stays clickable. */}
          {action ? <div className="relative z-10">{action}</div> : null}
        </div>
      </div>
    </article>
  );
}

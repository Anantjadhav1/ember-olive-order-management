import type { CategoryDto } from '@ember-olive/shared';
import { DIETARY_FILTERS, MENU_SORTS } from '@ember-olive/shared';
import { ChefHat, Search, SlidersHorizontal, Sprout, WheatOff, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '~/components/ui/button';
import { Switch } from '~/components/ui/controls';
import { NativeSelect } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '~/components/ui/sheet';
import { useDebouncedValue } from '~/hooks/use-debounced-value';
import { cn } from '~/lib/utils';
import { VegMark } from './dietary';
import type { MenuFilters } from './queries';

const SORT_LABELS: Record<(typeof MENU_SORTS)[number], string> = {
  popular: 'Most popular',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
  name: 'Name (A–Z)',
};

const DIET_LABELS: Record<
  (typeof DIETARY_FILTERS)[number],
  { label: string; icon: React.ReactNode }
> = {
  vegetarian: { label: 'Vegetarian', icon: <VegMark vegetarian className="size-3.5" /> },
  vegan: { label: 'Vegan', icon: <Sprout className="size-3.5" aria-hidden="true" /> },
  'gluten-free': {
    label: 'Gluten-free',
    icon: <WheatOff className="size-3.5" aria-hidden="true" />,
  },
};

interface FilterProps {
  filters: MenuFilters;
  update: (changes: Partial<MenuFilters>) => void;
}

export function SearchBox({ filters, update }: FilterProps) {
  const [value, setValue] = useState(filters.search ?? '');
  const debounced = useDebouncedValue(value.trim(), 300);
  const lastApplied = useRef(filters.search ?? '');

  // Push the debounced text into the URL (only when it actually changed).
  useEffect(() => {
    if (debounced === lastApplied.current) return;
    lastApplied.current = debounced;
    update({ search: debounced || undefined });
  }, [debounced, update]);

  return (
    <div className="relative w-full md:max-w-xs">
      <label htmlFor="menu-search" className="sr-only">
        Search the menu
      </label>
      <Search
        className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-charcoal-500"
        aria-hidden="true"
      />
      <input
        id="menu-search"
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value.slice(0, 80))}
        placeholder="Search dishes, ingredients…"
        className="h-11 w-full rounded-full border border-input bg-paper pr-10 pl-11 text-[0.9375rem] placeholder:text-charcoal-500 focus-visible:border-ember-500 focus-visible:ring-4 focus-visible:ring-ember-400/15 focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
        autoComplete="off"
      />
      {value ? (
        <button
          type="button"
          onClick={() => setValue('')}
          className="absolute top-1/2 right-2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-charcoal-600 hover:bg-sand"
          aria-label="Clear search"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export function CategoryPills({
  categories,
  filters,
  update,
}: FilterProps & { categories: CategoryDto[] }) {
  const items = [
    { slug: undefined, name: 'All dishes', count: undefined },
    ...categories.map((c) => ({ slug: c.slug, name: c.name, count: c.itemCount })),
  ];
  return (
    <nav
      aria-label="Menu categories"
      className="-mx-[var(--spacing-gutter)] scrollbar-none overflow-x-auto px-[var(--spacing-gutter)]"
    >
      <ul className="flex w-max gap-1.5">
        {items.map((item) => {
          const active = (filters.category ?? undefined) === item.slug;
          return (
            <li key={item.slug ?? 'all'}>
              <button
                type="button"
                onClick={() => update({ category: item.slug })}
                aria-pressed={active}
                className={cn(
                  'relative inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors',
                  active ? 'text-ivory' : 'text-charcoal-800 hover:bg-charcoal-950/[0.06]',
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="active-category"
                    className="absolute inset-0 rounded-full bg-charcoal-950"
                    transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                    aria-hidden="true"
                  />
                ) : null}
                <span className="relative">{item.name}</span>
                {item.count !== undefined ? (
                  <span
                    className={cn(
                      'relative text-xs tabular-nums',
                      active ? 'text-ivory/70' : 'text-charcoal-500',
                    )}
                  >
                    {item.count}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function toggle(list: string[] | undefined, value: string) {
  const current = list ?? [];
  return current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value];
}

export function DietChips({ filters, update, className }: FilterProps & { className?: string }) {
  return (
    <div
      className={cn('flex flex-wrap gap-2', className)}
      role="group"
      aria-label="Dietary filters"
    >
      {DIETARY_FILTERS.map((diet) => {
        const active = filters.diet?.includes(diet) ?? false;
        return (
          <button
            key={diet}
            type="button"
            aria-pressed={active}
            onClick={() => update({ diet: toggle(filters.diet, diet) })}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors',
              active
                ? 'border-olive-500 bg-olive-50 text-olive-700'
                : 'border-sand-400 text-charcoal-800 hover:border-charcoal-500',
            )}
          >
            {DIET_LABELS[diet].icon}
            {DIET_LABELS[diet].label}
          </button>
        );
      })}
      <button
        type="button"
        aria-pressed={filters.chefSpecial ?? false}
        onClick={() => update({ chefSpecial: !filters.chefSpecial })}
        className={cn(
          'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors',
          filters.chefSpecial
            ? 'border-ember-400 bg-ember-50 text-ember-700'
            : 'border-sand-400 text-charcoal-800 hover:border-charcoal-500',
        )}
      >
        <ChefHat className="size-3.5" aria-hidden="true" /> Chef recommends
      </button>
    </div>
  );
}

export function SortAndAvailability({
  filters,
  update,
  idPrefix = 'menu',
}: FilterProps & { idPrefix?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex items-center gap-2.5">
        <Switch
          id={`${idPrefix}-available`}
          checked={filters.availableOnly ?? false}
          onCheckedChange={(checked) => update({ availableOnly: checked })}
        />
        <Label htmlFor={`${idPrefix}-available`} className="font-medium">
          Hide sold-out
        </Label>
      </div>
      <div className="flex items-center gap-2">
        <Label htmlFor={`${idPrefix}-sort`} className="sr-only">
          Sort dishes
        </Label>
        <NativeSelect
          id={`${idPrefix}-sort`}
          value={filters.sort ?? 'popular'}
          onChange={(event) => update({ sort: event.target.value })}
          className="h-10 w-52 rounded-full text-sm"
        >
          {MENU_SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {SORT_LABELS[sort]}
            </option>
          ))}
        </NativeSelect>
      </div>
    </div>
  );
}

/** Small screens: dietary filters, availability and sort live in a bottom sheet. */
export function MobileFilterSheet({
  filters,
  update,
  activeCount,
  resultCount,
}: FilterProps & { activeCount: number; resultCount: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        size="md"
        onClick={() => setOpen(true)}
        className="md:hidden"
        aria-haspopup="dialog"
      >
        <SlidersHorizontal aria-hidden="true" /> Filters
        {activeCount ? (
          <span className="rounded-full bg-ember-600 px-1.5 text-xs text-white tabular-nums">
            {activeCount}
          </span>
        ) : null}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="pb-6">
          <SheetHeader>
            <SheetTitle>Filter the menu</SheetTitle>
            <SheetDescription>{resultCount} dishes match right now.</SheetDescription>
          </SheetHeader>
          <div className="space-y-6 overflow-y-auto px-6">
            <DietChips filters={filters} update={update} />
            <SortAndAvailability filters={filters} update={update} idPrefix="mobile" />
            <Button variant="primary" size="lg" className="w-full" onClick={() => setOpen(false)}>
              Show {resultCount} dishes
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

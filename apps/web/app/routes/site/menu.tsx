import { dehydrate, HydrationBoundary, useQuery } from '@tanstack/react-query';
import { SearchX } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { ShouldRevalidateFunctionArgs } from 'react-router';
import { EmptyState, ErrorState } from '~/components/feedback/states';
import { Button } from '~/components/ui/button';
import { Pagination } from '~/components/ui/pagination';
import { Skeleton } from '~/components/ui/skeleton';
import { AddToCartButton } from '~/features/cart/add-to-cart-button';
import { DishCard } from '~/features/menu/dish-card';
import {
  CategoryPills,
  DietChips,
  MobileFilterSheet,
  SearchBox,
  SortAndAvailability,
} from '~/features/menu/menu-filters';
import {
  categoriesQuery,
  filtersFromSearchParams,
  menuListQuery,
  MENU_PAGE_SIZE,
} from '~/features/menu/queries';
import { useMenuFilters } from '~/features/menu/use-menu-filters';
import { serverFetcher } from '~/lib/api/api.server';
import { createServerQueryClient } from '~/lib/query-client';
import { cn, plural } from '~/lib/utils';
import type { Route } from './+types/menu';

export function meta(): Route.MetaDescriptors {
  return [
    { title: 'The menu · EMBER & OLIVE' },
    {
      name: 'description',
      content:
        'Wood-fired pizza, fresh pasta, hearth-grilled meats, salads and desserts. Order online for delivery.',
    },
  ];
}

/** The first page of results is rendered on the server, with the filters from the URL. */
export async function loader({ request }: Route.LoaderArgs) {
  const filters = filtersFromSearchParams(new URL(request.url).searchParams);
  const queryClient = createServerQueryClient();
  await Promise.all([
    queryClient.prefetchQuery(menuListQuery(filters, serverFetcher)),
    queryClient.prefetchQuery(categoriesQuery(serverFetcher)),
  ]);
  return { dehydratedState: dehydrate(queryClient) };
}

/** Filter changes are fetched by TanStack Query in the browser, so skip the server loader. */
export function shouldRevalidate({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  return currentUrl.pathname === nextUrl.pathname ? false : defaultShouldRevalidate;
}

function MenuSkeleton() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4" aria-busy="true">
      <span className="sr-only">Loading dishes…</span>
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-2xl border border-sand-300 bg-paper">
          <Skeleton className="aspect-[4/3] rounded-none" />
          <div className="space-y-3 p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-8 w-28" />
          </div>
        </div>
      ))}
    </div>
  );
}

function MenuPage() {
  const { filters, update, hrefForPage, activeFilterCount } = useMenuFilters();
  const [searchKey, setSearchKey] = useState(0);
  const categories = useQuery(categoriesQuery());
  const menu = useQuery(menuListQuery(filters));
  const result = menu.data;
  const activeCategory = categories.data?.find((category) => category.slug === filters.category);
  const hasAnyFilter = Boolean(filters.search || filters.category || activeFilterCount);

  const clearAll = () => {
    setSearchKey((key) => key + 1);
    update({
      search: undefined,
      category: undefined,
      diet: [],
      availableOnly: false,
      chefSpecial: false,
    });
  };

  return (
    <>
      <header className="container-page pt-12 pb-8 md:pt-16">
        <p className="flex items-center gap-3 eyebrow text-ember-600">
          <span className="h-px w-8 bg-ember-400" aria-hidden="true" /> The menu
        </p>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-6">
          <h1 className="max-w-3xl font-display text-display-xl text-balance">
            {activeCategory ? (
              activeCategory.name
            ) : (
              <>
                Cooked over fire, <span className="text-olive-500 italic">made to share.</span>
              </>
            )}
          </h1>
          <p className="max-w-sm text-charcoal-700">
            {activeCategory?.description ??
              'Everything is cooked to order. Dishes marked sold out come back as soon as the kitchen restocks.'}
          </p>
        </div>
      </header>

      <div className="sticky top-[4.5rem] z-30 border-y border-sand-300 bg-ivory/95 backdrop-blur-md">
        <div className="container-page space-y-3 py-3">
          {categories.data ? (
            <CategoryPills categories={categories.data} filters={filters} update={update} />
          ) : (
            <Skeleton className="h-10 w-full max-w-2xl" />
          )}
          <div className="flex items-center gap-3">
            <SearchBox key={searchKey} filters={filters} update={update} />
            <MobileFilterSheet
              filters={filters}
              update={update}
              activeCount={activeFilterCount}
              resultCount={result?.meta.total ?? 0}
            />
            <DietChips filters={filters} update={update} className="hidden md:flex" />
            <div className="ml-auto hidden xl:block">
              <SortAndAvailability filters={filters} update={update} />
            </div>
          </div>
          <div className="hidden md:block xl:hidden">
            <SortAndAvailability filters={filters} update={update} idPrefix="tablet" />
          </div>
        </div>
      </div>

      <section className="container-page py-10" aria-labelledby="results-heading">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2
            id="results-heading"
            className="text-sm font-semibold text-charcoal-700"
            aria-live="polite"
          >
            {result ? plural(result.meta.total, 'dish', 'dishes') : 'Loading dishes'}
            {filters.search ? <> matching “{filters.search}”</> : null}
          </h2>
          {hasAnyFilter ? (
            <Button variant="link" size="sm" onClick={clearAll}>
              Clear all filters
            </Button>
          ) : null}
        </div>

        {menu.isPending ? (
          <MenuSkeleton />
        ) : menu.isError ? (
          <ErrorState
            title="We could not load the menu"
            error={menu.error}
            onRetry={() => void menu.refetch()}
          />
        ) : result && result.data.length === 0 ? (
          <EmptyState
            icon={<SearchX className="size-6" aria-hidden="true" />}
            title="Nothing on the fire matches that"
            description="Try a different search, or remove a filter or two."
            action={
              <Button variant="outline" onClick={clearAll}>
                Clear all filters
              </Button>
            }
          />
        ) : result ? (
          <>
            <motion.ul
              className={cn(
                'grid gap-6 transition-opacity sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4',
                menu.isPlaceholderData && 'opacity-60',
              )}
              aria-busy={menu.isFetching || undefined}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {result.data.map((item, index) => (
                  <motion.li
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <DishCard
                      item={item}
                      priority={index < 3}
                      sizes="(min-width: 1536px) 22vw, (min-width: 1024px) 30vw, (min-width: 640px) 46vw, 92vw"
                      action={<AddToCartButton item={item} />}
                    />
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
            <Pagination
              className="mt-12"
              page={result.meta.page}
              totalPages={result.meta.totalPages}
              hrefFor={hrefForPage}
              label="Menu pages"
            />
            <p className="mt-4 text-center text-xs text-charcoal-500">
              Showing {(result.meta.page - 1) * MENU_PAGE_SIZE + 1}–
              {Math.min(result.meta.page * MENU_PAGE_SIZE, result.meta.total)} of{' '}
              {result.meta.total}
            </p>
          </>
        ) : null}
      </section>
    </>
  );
}

export default function MenuRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData.dehydratedState}>
      <MenuPage />
    </HydrationBoundary>
  );
}

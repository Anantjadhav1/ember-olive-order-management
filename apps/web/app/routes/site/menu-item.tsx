import { dehydrate, HydrationBoundary, useQuery } from '@tanstack/react-query';
import { ChefHat, ChevronRight, Clock, Flame } from 'lucide-react';
import { motion } from 'motion/react';
import { data, Link, useParams } from 'react-router';
import { ErrorState } from '~/components/feedback/states';
import { Skeleton } from '~/components/ui/skeleton';
import { AddToCartButton } from '~/features/cart/add-to-cart-button';
import { ItemCustomizer } from '~/features/cart/item-customizer';
import { DietaryTags, VegMark } from '~/features/menu/dietary';
import { DishCard } from '~/features/menu/dish-card';
import { menuItemQuery, menuListQuery } from '~/features/menu/queries';
import { serverFetcher } from '~/lib/api/api.server';
import { isApiError } from '~/lib/api/errors';
import { money } from '~/lib/format';
import { useViewTransitionTarget } from '~/hooks/use-view-transition-target';
import { dishImage } from '~/lib/media';
import { createServerQueryClient } from '~/lib/query-client';
import type { Route } from './+types/menu-item';

export async function loader({ params }: Route.LoaderArgs) {
  const queryClient = createServerQueryClient();
  try {
    const item = await queryClient.fetchQuery(menuItemQuery(params.slug, serverFetcher));
    return { dehydratedState: dehydrate(queryClient), item };
  } catch (error) {
    if (isApiError(error) && error.status === 404) {
      throw data(null, { status: 404, statusText: 'Not Found' });
    }
    // The API is down: render the page shell and let the browser retry.
    return { dehydratedState: dehydrate(queryClient), item: null };
  }
}

export function meta({ loaderData }: Route.MetaArgs): Route.MetaDescriptors {
  const item = loaderData?.item;
  if (!item) return [{ title: 'Dish · EMBER & OLIVE' }];
  const image = item.imageUrl?.replace(/-\d+\.webp$/, '-1100.webp');
  return [
    { title: `${item.name} · EMBER & OLIVE` },
    { name: 'description', content: item.shortDescription },
    { property: 'og:title', content: item.name },
    { property: 'og:description', content: item.shortDescription },
    ...(image ? [{ property: 'og:image', content: image }] : []),
  ];
}

function Related({ categorySlug, currentId }: { categorySlug: string; currentId: number }) {
  const { data: related } = useQuery(
    menuListQuery({ category: categorySlug, availableOnly: true }),
  );
  const items = (related?.data ?? []).filter((item) => item.id !== currentId).slice(0, 3);
  if (!items.length) return null;
  return (
    <section
      aria-labelledby="related-heading"
      className="container-page border-t border-sand-300 py-section"
    >
      <h2 id="related-heading" className="font-display text-display-md">
        Pairs well <span className="text-ember-600 italic">with…</span>
      </h2>
      <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.id}>
            <DishCard
              item={item}
              sizes="(min-width: 1024px) 30vw, 92vw"
              action={<AddToCartButton item={item} />}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function DishPage() {
  const { slug = '' } = useParams();
  const { data: item, isPending, isError, error, refetch } = useQuery(menuItemQuery(slug));
  const morphing = useViewTransitionTarget(`/menu/${slug}`);

  if (isPending) {
    return (
      <div className="container-page grid gap-10 py-12 lg:grid-cols-2">
        <Skeleton className="aspect-[4/3]" />
        <div className="space-y-4">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-14 w-3/4" />
          <Skeleton className="h-24" />
        </div>
      </div>
    );
  }
  if (isError) {
    return (
      <div className="container-page py-16">
        <ErrorState error={error} onRetry={() => void refetch()} />
      </div>
    );
  }

  const image = dishImage(item.imageUrl, '(min-width: 1024px) 50vw, 100vw');
  return (
    <>
      <div className="container-page pt-8 pb-section">
        <nav aria-label="Breadcrumb" className="mb-8">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-charcoal-600">
            <li className="flex items-center gap-1.5">
              <Link to="/menu" viewTransition className="hover:text-charcoal-950">
                Menu
              </Link>
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </li>
            <li className="flex items-center gap-1.5">
              <Link
                to={`/menu?category=${item.category.slug}`}
                viewTransition
                className="hover:text-charcoal-950"
              >
                {item.category.name}
              </Link>
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </li>
            <li aria-current="page" className="font-semibold text-charcoal-950">
              {item.name}
            </li>
          </ol>
        </nav>

        <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <motion.div
            // When the photo morphs in from a menu card, the view transition is the entrance.
            initial={morphing ? false : { opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="lg:sticky lg:top-28 lg:self-start"
          >
            <div
              className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand shadow-lift"
              style={morphing ? { viewTransitionName: 'dish-photo' } : undefined}
            >
              {image ? (
                <img
                  src={image.src}
                  srcSet={image.srcSet}
                  sizes={image.sizes}
                  alt={item.imageAlt ?? item.name}
                  fetchPriority="high"
                  className="size-full object-cover"
                />
              ) : null}
              {!item.isAvailable ? (
                <span className="absolute top-4 left-4 rounded-full bg-charcoal-950 px-3 py-1.5 text-sm font-bold text-ivory">
                  Sold out today
                </span>
              ) : null}
            </div>
          </motion.div>

          <div className="space-y-8">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <VegMark vegetarian={item.isVegetarian} />
                <span className="eyebrow text-charcoal-600">{item.category.name}</span>
                {item.isChefSpecial ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-ember-50 px-2.5 py-1 text-xs font-bold text-ember-700">
                    <ChefHat className="size-3.5" aria-hidden="true" /> Chef recommends
                  </span>
                ) : null}
              </div>
              <h1 className="font-display text-display-lg text-balance">{item.name}</h1>
              <p className="font-display text-display-sm tabular-nums">{money(item.priceMinor)}</p>
              <p className="text-lg leading-relaxed text-charcoal-700">{item.description}</p>
              <DietaryTags
                isVegetarian={item.isVegetarian}
                isVegan={item.isVegan}
                isGlutenFree={item.isGlutenFree}
                spiceLevel={item.spiceLevel}
                size="md"
              />
            </div>

            <dl className="grid grid-cols-2 gap-4 rounded-2xl border border-sand-300 bg-paper p-5 text-sm sm:grid-cols-3">
              <div>
                <dt className="flex items-center gap-1.5 text-charcoal-600">
                  <Clock className="size-4" aria-hidden="true" /> Ready in
                </dt>
                <dd className="mt-1 font-semibold">about {item.prepTimeMinutes} min</dd>
              </div>
              {item.calories !== null ? (
                <div>
                  <dt className="flex items-center gap-1.5 text-charcoal-600">
                    <Flame className="size-4" aria-hidden="true" /> Energy
                  </dt>
                  <dd className="mt-1 font-semibold">{item.calories} kcal</dd>
                </div>
              ) : null}
              <div className="col-span-2 sm:col-span-1">
                <dt className="text-charcoal-600">Allergens</dt>
                <dd className="mt-1 font-semibold capitalize">
                  {item.allergens.length ? item.allergens.join(', ') : 'None declared'}
                </dd>
              </div>
            </dl>

            <div className="rounded-2xl border border-sand-300 bg-paper p-5 sm:p-7">
              <ItemCustomizer key={item.id} item={item} />
            </div>
          </div>
        </div>
      </div>
      <Related categorySlug={item.category.slug} currentId={item.id} />
    </>
  );
}

export default function MenuItemRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData.dehydratedState}>
      <DishPage />
    </HydrationBoundary>
  );
}

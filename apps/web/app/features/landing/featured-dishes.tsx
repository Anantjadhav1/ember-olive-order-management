import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { ErrorState } from '~/components/feedback/states';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { AddToCartButton } from '~/features/cart/add-to-cart-button';
import { DishCard } from '~/features/menu/dish-card';
import { featuredQuery } from '~/features/menu/queries';
import { SectionHeading } from './section-heading';

export function FeaturedDishes() {
  const { data, isPending, isError, error, refetch } = useQuery(featuredQuery());
  const [lead, ...rest] = data ?? [];

  return (
    <section
      id="featured"
      aria-labelledby="featured-title"
      className="scroll-mt-20 bg-ivory py-section"
    >
      <div className="container-page">
        <div className="mb-14 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            id="featured-title"
            eyebrow="From the hearth"
            title={
              <>
                This week’s <span className="text-ember-600 italic">fire favourites.</span>
              </>
            }
            description="The dishes our regulars order again and again, straight from the live-fire menu."
          />
          <Button
            asChild
            variant="outline"
            size="lg"
            className="self-start lg:self-auto"
            data-reveal
          >
            <Link to="/menu">
              See the full menu <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>

        {isPending ? (
          <div className="grid gap-6 lg:grid-cols-12" aria-busy="true">
            <Skeleton className="h-[34rem] lg:col-span-7" />
            <div className="grid gap-6 lg:col-span-5">
              <Skeleton className="h-64" />
              <Skeleton className="h-64" />
            </div>
          </div>
        ) : isError ? (
          <ErrorState title="The menu is warming up" error={error} onRetry={() => void refetch()} />
        ) : lead ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7" data-reveal>
              <DishCard
                item={lead}
                index={0}
                variant="feature"
                sizes="(min-width: 1024px) 56vw, 92vw"
                action={<AddToCartButton item={lead} />}
                className="lg:min-h-[38rem]"
              />
            </div>
            <div
              className="grid gap-6 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1"
              data-reveal-group
            >
              {rest.slice(0, 2).map((item, index) => (
                <DishCard
                  key={item.id}
                  item={item}
                  index={index + 1}
                  sizes="(min-width: 1024px) 38vw, (min-width: 640px) 46vw, 92vw"
                  action={<AddToCartButton item={item} />}
                />
              ))}
            </div>
            {rest.length > 2 ? (
              <div className="grid gap-6 sm:grid-cols-3 lg:col-span-12" data-reveal-group>
                {rest.slice(2, 5).map((item, index) => (
                  <DishCard
                    key={item.id}
                    item={item}
                    index={index + 3}
                    sizes="(min-width: 640px) 31vw, 92vw"
                    action={<AddToCartButton item={item} />}
                  />
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-charcoal-600">
            Featured dishes will appear here once the kitchen sets them.
          </p>
        )}
      </div>
    </section>
  );
}

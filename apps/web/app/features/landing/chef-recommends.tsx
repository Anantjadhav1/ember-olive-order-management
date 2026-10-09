import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router';
import { Skeleton } from '~/components/ui/skeleton';
import { chefSpecialsQuery } from '~/features/menu/queries';
import { money } from '~/lib/format';
import { dishImage, editorialImage } from '~/lib/media';
import { SectionHeading } from './section-heading';

/** A horizontally scrolling rail (native scroll-snap, keyboard and touch friendly). */
export function ChefRecommends() {
  const railRef = useRef<HTMLUListElement>(null);
  const { data, isPending, isError } = useQuery(chefSpecialsQuery());
  const chef = editorialImage('chef-plating', '(min-width: 1024px) 30vw, 92vw');

  const scrollBy = (direction: 1 | -1) => {
    const rail = railRef.current;
    if (!rail) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rail.scrollBy({
      left: direction * rail.clientWidth * 0.8,
      behavior: reduce ? 'auto' : 'smooth',
    });
  };

  if (isError) return null;

  return (
    <section
      aria-labelledby="chef-title"
      className="grain overflow-hidden bg-olive-800 py-section text-ivory"
    >
      <div className="relative z-10 container-page">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,22rem)_1fr] lg:gap-16">
          <div className="flex flex-col gap-8">
            <SectionHeading
              id="chef-title"
              tone="light"
              eyebrow="Chef recommends"
              title={
                <>
                  Plates we <span className="text-ember-300 italic">can’t stop</span> cooking.
                </>
              }
              description="Hand-picked by our head chef for the season: smoke, char and something unexpected on every plate."
            />
            <figure
              data-image-reveal
              className="relative hidden aspect-[4/5] overflow-hidden rounded-2xl lg:block"
            >
              <img
                src={chef.src}
                srcSet={chef.srcSet}
                sizes={chef.sizes}
                alt="A chef carefully finishing a plate under warm pendant lights"
                loading="lazy"
                className="size-full object-cover"
              />
            </figure>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => scrollBy(-1)}
                className="inline-flex size-12 items-center justify-center rounded-full border border-ivory/30 transition-colors hover:bg-ivory hover:text-olive-800"
                aria-label="Scroll recommendations left"
              >
                <ArrowLeft className="size-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollBy(1)}
                className="inline-flex size-12 items-center justify-center rounded-full border border-ivory/30 transition-colors hover:bg-ivory hover:text-olive-800"
                aria-label="Scroll recommendations right"
              >
                <ArrowRight className="size-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <ul
            ref={railRef}
            className="-mr-[var(--spacing-gutter)] scrollbar-none flex snap-x snap-mandatory gap-5 overflow-x-auto pr-[var(--spacing-gutter)] pb-4"
            aria-label="Chef's recommendations"
            tabIndex={0}
          >
            {isPending
              ? Array.from({ length: 3 }, (_, index) => (
                  <li key={index} className="w-[78%] shrink-0 sm:w-[24rem]">
                    <Skeleton className="aspect-[3/4] bg-ivory/10" />
                  </li>
                ))
              : (data ?? []).map((item) => {
                  const image = dishImage(item.imageUrl, '(min-width: 640px) 24rem, 78vw');
                  return (
                    <li key={item.id} className="w-[78%] shrink-0 snap-start sm:w-[24rem]">
                      <Link
                        to={`/menu/${item.slug}`}
                        className="group relative block aspect-[3/4] overflow-hidden rounded-2xl bg-charcoal-900"
                      >
                        {image ? (
                          <img
                            src={image.src}
                            srcSet={image.srcSet}
                            sizes={image.sizes}
                            alt={item.imageAlt ?? item.name}
                            loading="lazy"
                            className="absolute inset-0 size-full object-cover transition-transform duration-[1400ms] ease-out-expo group-hover:scale-105"
                          />
                        ) : null}
                        <span className="absolute inset-0 bg-gradient-to-t from-charcoal-950/90 via-charcoal-950/20 to-transparent" />
                        <span className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-6">
                          <span className="eyebrow text-[0.65rem] text-ember-200">
                            {item.category.name}
                          </span>
                          <span className="font-display text-display-sm leading-tight text-ivory">
                            {item.name}
                          </span>
                          <span className="line-clamp-2 text-sm text-ivory/75">
                            {item.shortDescription}
                          </span>
                          <span className="mt-2 inline-flex items-center justify-between font-display text-xl text-ivory">
                            {money(item.priceMinor)}
                            <ArrowRight
                              className="size-5 transition-transform group-hover:translate-x-1"
                              aria-hidden="true"
                            />
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
          </ul>
        </div>
      </div>
    </section>
  );
}

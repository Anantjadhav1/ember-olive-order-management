import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '~/components/ui/button';
import { publicConfigQuery } from '~/features/menu/queries';
import { money } from '~/lib/format';
import { editorialImage } from '~/lib/media';

export function OrderCta() {
  const { data: config } = useQuery(publicConfigQuery());
  const spread = editorialImage('spread', '(min-width: 1024px) 45vw, 100vw');

  return (
    <section aria-labelledby="order-cta-title" className="bg-ivory py-section">
      <div className="container-page">
        <div className="grain grid overflow-hidden rounded-[2rem] bg-ember-600 text-white lg:grid-cols-[1.1fr_1fr]">
          <div className="relative z-10 flex flex-col justify-between gap-12 p-8 sm:p-12 lg:p-16">
            <div>
              <p className="mb-6 eyebrow text-ember-100" data-reveal>
                Order online
              </p>
              <h2
                id="order-cta-title"
                data-split-heading
                className="font-display text-display-xl text-balance"
              >
                Hungry? The fire’s <span className="italic">already lit.</span>
              </h2>
              <p data-reveal className="mt-6 max-w-md text-lg leading-relaxed text-white/85">
                Build your order in a couple of minutes, then follow it from our hearth to your door
                in real time.
              </p>
            </div>
            <div className="flex flex-col gap-8" data-reveal>
              <Button
                asChild
                size="xl"
                className="self-start bg-ivory text-charcoal-950 hover:bg-white"
              >
                <Link to="/menu">
                  Start your order
                  <ArrowRight
                    className="transition-transform group-hover/button:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </Button>
              {config ? (
                <dl className="grid grid-cols-2 gap-6 border-t border-white/20 pt-6 text-sm sm:grid-cols-3">
                  {config.freeDeliveryThresholdMinor !== null ? (
                    <div>
                      <dt className="text-white/70">Free delivery over</dt>
                      <dd className="mt-1 font-display text-2xl">
                        {money(config.freeDeliveryThresholdMinor)}
                      </dd>
                    </div>
                  ) : null}
                  <div>
                    <dt className="text-white/70">Minimum order</dt>
                    <dd className="mt-1 font-display text-2xl">
                      {money(config.minOrderSubtotalMinor)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-white/70">Typical delivery</dt>
                    <dd className="mt-1 font-display text-2xl">
                      ~{config.estimatedDeliveryMinutes} min
                    </dd>
                  </div>
                </dl>
              ) : null}
            </div>
          </div>
          <div data-image-reveal className="relative min-h-80 overflow-hidden lg:min-h-full">
            <img
              src={spread.src}
              srcSet={spread.srcSet}
              sizes={spread.sizes}
              alt="A table spread with grilled meats, salad and dipping sauces"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 size-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

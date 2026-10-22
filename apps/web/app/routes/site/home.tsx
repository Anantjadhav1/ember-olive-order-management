import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { useRef } from 'react';
import { ChefRecommends } from '~/features/landing/chef-recommends';
import { FeaturedDishes } from '~/features/landing/featured-dishes';
import { Hero } from '~/features/landing/hero';
import { Ingredients } from '~/features/landing/ingredients';
import { Marquee } from '~/features/landing/marquee';
import { OrderCta } from '~/features/landing/order-cta';
import { Philosophy } from '~/features/landing/philosophy';
import { SignatureDessert } from '~/features/landing/signature-dessert';
import { Testimonials } from '~/features/landing/testimonials';
import { useLandingMotion } from '~/features/landing/use-landing-motion';
import { useSmoothScroll } from '~/features/landing/use-smooth-scroll';
import { Visit } from '~/features/landing/visit';
import { chefSpecialsQuery, featuredQuery, publicConfigQuery } from '~/features/menu/queries';
import { serverFetcher } from '~/lib/api/api.server';
import { createServerQueryClient } from '~/lib/query-client';
import { SITE } from '~/content/site';
import type { Route } from './+types/home';

export function meta(): Route.MetaDescriptors {
  const title = `${SITE.name} · ${SITE.tagline}`;
  return [
    { title },
    { name: 'description', content: SITE.description },
    { property: 'og:title', content: title },
    { property: 'og:description', content: SITE.description },
    { property: 'og:type', content: 'website' },
    { property: 'og:image', content: '/media/editorial/pizza-board-1600.webp' },
  ];
}

/** Server-rendered: featured dishes, chef specials and pricing config arrive with the HTML. */
export async function loader() {
  const queryClient = createServerQueryClient();
  await Promise.all([
    queryClient.prefetchQuery(featuredQuery(serverFetcher)),
    queryClient.prefetchQuery(chefSpecialsQuery(serverFetcher)),
    queryClient.prefetchQuery(publicConfigQuery(serverFetcher)),
  ]);
  return { dehydratedState: dehydrate(queryClient) };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const scopeRef = useRef<HTMLDivElement>(null);
  useLandingMotion(scopeRef);
  useSmoothScroll();

  return (
    <HydrationBoundary state={loaderData.dehydratedState}>
      <div ref={scopeRef}>
        <Hero />
        <Marquee />
        <FeaturedDishes />
        <SignatureDessert />
        <Philosophy />
        <Ingredients />
        <ChefRecommends />
        <OrderCta />
        <Testimonials />
        <Visit />
      </div>
    </HydrationBoundary>
  );
}

import { ArrowDown, ArrowRight, Flame } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '~/components/ui/button';
import { useHydrated } from '~/hooks/use-hydrated';
import { usePrefersReducedMotion } from '~/hooks/use-media-query';
import { editorialImage, type EditorialImageName } from '~/lib/media';

/**
 * Optional cinematic hero video. Drop an MP4/WebM (e.g. generated with Higgsfield) into
 * apps/web/public/media/hero/ and set these paths. When it is null (the default), or when
 * the visitor prefers reduced motion or has Save-Data enabled, the hero uses the
 * crossfading photograph sequence below, which needs no video at all.
 */
const HERO_VIDEO: { mp4?: string; webm?: string; poster: EditorialImageName } | null = null;

const SLIDES: Array<{ name: EditorialImageName; alt: string }> = [
  { name: 'wood-oven', alt: 'A blistered pizza resting in front of a blazing wood-fired oven' },
  { name: 'sliced-steak', alt: 'Sliced, flame-grilled steak resting on a dark board' },
  { name: 'pizza-board', alt: 'A blistered wood-fired pizza on a rustic table' },
];

/** Video only after hydration, never for reduced-motion users or Save-Data connections. */
function useAllowVideo() {
  const hydrated = useHydrated();
  const reduceMotion = usePrefersReducedMotion();
  if (!HERO_VIDEO || !hydrated || reduceMotion) return false;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return !connection?.saveData;
}

function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  if (!HERO_VIDEO || failed) return null;
  const poster = editorialImage(HERO_VIDEO.poster);
  return (
    <video
      ref={ref}
      className="absolute inset-0 size-full object-cover"
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      poster={poster.src}
      aria-hidden="true"
      onError={() => setFailed(true)}
    >
      {HERO_VIDEO.webm ? <source src={HERO_VIDEO.webm} type="video/webm" /> : null}
      {HERO_VIDEO.mp4 ? <source src={HERO_VIDEO.mp4} type="video/mp4" /> : null}
    </video>
  );
}

const lineDelay = (index: number) => ({ animationDelay: `${180 + index * 110}ms` });

export function Hero() {
  const allowVideo = useAllowVideo();

  return (
    <section
      data-hero
      aria-labelledby="hero-title"
      className="grain relative isolate flex h-[100svh] min-h-[640px] items-end overflow-hidden bg-charcoal-950 text-ivory"
    >
      <div data-hero-media className="absolute inset-0 -z-10 will-change-transform">
        <div className="absolute inset-0 animate-fade-in">
          {SLIDES.map((slide, index) => {
            const image = editorialImage(slide.name);
            return (
              <img
                key={slide.name}
                data-hero-slide
                src={image.src}
                srcSet={image.srcSet}
                sizes="100vw"
                alt={index === 0 ? slide.alt : ''}
                aria-hidden={index === 0 ? undefined : true}
                fetchPriority={index === 0 ? 'high' : 'low'}
                loading={index === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className="absolute inset-0 size-full animate-hero-cycle object-cover"
                style={{ animationDelay: `${index * 8 - 0.6}s`, opacity: index === 0 ? 1 : 0 }}
              />
            );
          })}
          {allowVideo ? <HeroVideo /> : null}
        </div>
        {/* Scrims keep the copy legible over any photograph. */}
        <div className="absolute inset-0 bg-gradient-to-t from-charcoal-950 via-charcoal-950/45 to-charcoal-950/20" />
        <div className="absolute inset-0 bg-gradient-to-r from-charcoal-950/70 via-charcoal-950/10 to-transparent" />
      </div>

      <div data-hero-content className="relative z-10 container-page w-full pt-32 pb-10 sm:pb-14">
        <div className="grid items-end gap-10 lg:grid-cols-[1fr_auto]">
          <div className="max-w-5xl">
            <p
              className="mb-6 inline-flex animate-fade-up items-center gap-2 eyebrow text-ember-200"
              style={{ animationDelay: '80ms' }}
            >
              <Flame className="size-3.5 text-ember-400" aria-hidden="true" />
              Wood-fire kitchen · Pune
            </p>
            <h1 id="hero-title" className="font-display text-display-2xl text-ivory">
              <span className="block overflow-hidden pb-[0.06em]">
                <span className="block animate-rise-in" style={lineDelay(0)}>
                  Crafted with fire.
                </span>
              </span>
              <span className="block overflow-hidden pb-[0.08em]">
                <span className="block animate-rise-in text-ember-300 italic" style={lineDelay(1)}>
                  Served with love.
                </span>
              </span>
            </h1>
            <p
              className="mt-7 max-w-xl animate-fade-up text-lg leading-relaxed text-ivory/80 sm:text-xl"
              style={{ animationDelay: '520ms' }}
            >
              Hearth-cooked plates, 48-hour dough and cold-pressed olive oil, delivered warm from
              our 450°C fire to your table.
            </p>
            <div
              className="mt-9 flex animate-fade-up flex-wrap items-center gap-3"
              style={{ animationDelay: '640ms' }}
            >
              <Button asChild variant="ember" size="xl">
                <Link to="/menu">
                  Explore the menu
                  <ArrowRight
                    className="transition-transform group-hover/button:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </Button>
              <Button asChild variant="outline-light" size="xl">
                <a href="#story">Our story</a>
              </Button>
            </div>
          </div>

          <Link
            to="/menu/tomahawk-ribeye-for-two"
            className="group hidden w-72 animate-fade-up items-center gap-4 rounded-2xl border border-ivory/15 bg-charcoal-950/40 p-3 pr-5 backdrop-blur-md transition-colors hover:bg-charcoal-950/60 lg:flex"
            style={{ animationDelay: '820ms' }}
          >
            <img
              src="/media/dishes/tomahawk-ribeye-for-two-600.webp"
              alt=""
              className="size-16 rounded-xl object-cover"
              width={64}
              height={64}
            />
            <span className="min-w-0">
              <span className="block eyebrow text-[0.65rem] text-ember-200">
                Tonight from the hearth
              </span>
              <span className="mt-1 block font-display text-lg leading-tight">
                Tomahawk ribeye for two
              </span>
            </span>
            <ArrowRight
              className="ml-auto size-4 shrink-0 opacity-60 transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>

        <div
          className="mt-12 flex animate-fade-up flex-wrap items-center justify-between gap-6 border-t border-ivory/15 pt-6 text-sm text-ivory/70"
          style={{ animationDelay: '900ms' }}
        >
          <ul className="flex flex-wrap gap-x-8 gap-y-2">
            <li>
              <span className="font-display text-xl text-ivory">450°C</span> wood-fired hearth
            </li>
            <li>
              <span className="font-display text-xl text-ivory">48 h</span> fermented dough
            </li>
            <li>
              <span className="font-display text-xl text-ivory">~35 min</span> to your door
            </li>
          </ul>
          <a
            href="#featured"
            className="hidden items-center gap-2 rounded-full px-2 py-1 transition-colors hover:text-ivory sm:inline-flex"
          >
            Scroll to taste <ArrowDown className="size-4 animate-bounce" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}

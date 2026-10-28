import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, ChevronsDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { dishImage } from '~/lib/media';
import { cn } from '~/lib/utils';
import type { DessertScene, SceneQuality } from './signature-dish/cake-scene';
import { DESSERT_STEPS, stepAt } from './signature-dish/steps';

export const SIGNATURE_DESSERT = {
  slug: 'ember-black-forest-cake',
  name: 'Ember Black Forest',
} as const;

type SceneStatus = 'idle' | 'loading' | 'ready' | 'unsupported';

function pickQuality(): SceneQuality {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const small = window.matchMedia('(max-width: 767px)').matches;
  const modest = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  return small || modest ? 'low' : 'high';
}

/**
 * "Built layer by layer": the signature dessert is assembled in 3D as the visitor scrolls.
 *
 * The section pins for a few screens and a scrubbed ScrollTrigger maps the scroll position
 * onto the scene's timeline, so scrolling back takes the cake apart again. The pin exists
 * from the first render; three.js and the scene load only when the section approaches,
 * and frames are drawn only while it is on screen. With reduced motion there is no pin:
 * the finished cake is drawn once and every step is listed. Without WebGL, a photograph
 * stands in for the scene.
 */
export function SignatureDessert() {
  const sectionRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const hintRef = useRef<HTMLParagraphElement>(null);
  const sceneRef = useRef<DessertScene | null>(null);
  const progressRef = useRef(0);
  const visibleRef = useRef(false);
  const staticRef = useRef(false);
  const [active, setActive] = useState(0);
  const [staticMode, setStaticMode] = useState(false);
  const [status, setStatus] = useState<SceneStatus>('idle');

  // Pinned, scrubbed scroll sequence (or the static version for reduced motion).
  useGSAP(
    () => {
      gsap.registerPlugin(ScrollTrigger);
      const mm = gsap.matchMedia();
      mm.add(
        // GSAP only runs this when at least one query matches, so both motion
        // preferences are listed: exactly one of them always does.
        {
          motionOk: '(prefers-reduced-motion: no-preference)',
          reduceMotion: '(prefers-reduced-motion: reduce)',
          compact: '(max-width: 767px)',
        },
        (context) => {
          const { motionOk, compact } = context.conditions as {
            motionOk: boolean;
            compact: boolean;
          };
          staticRef.current = !motionOk;
          setStaticMode(!motionOk);
          if (!motionOk) {
            progressRef.current = 1;
            sceneRef.current?.stop();
            sceneRef.current?.setProgress(1);
            sceneRef.current?.renderOnce();
            return;
          }
          // ScrollTrigger sets the real position from the scroll offset straight away.
          const state = { progress: 0 };
          gsap.to(state, {
            progress: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top top',
              end: () => `+=${window.innerHeight * (compact ? 3.2 : 4.2)}`,
              pin: true,
              scrub: 0.9,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              // Refresh before the triggers further down, which depend on this pin's spacing.
              refreshPriority: 1,
            },
            onUpdate: () => {
              progressRef.current = state.progress;
              sceneRef.current?.setProgress(state.progress);
              if (barRef.current) barRef.current.style.transform = `scaleX(${state.progress})`;
              if (hintRef.current) {
                hintRef.current.style.opacity = String(Math.max(0, 1 - state.progress * 25));
              }
              const next = stepAt(state.progress);
              setActive((current) => (current === next ? current : next));
            },
          });
        },
      );
    },
    { scope: sectionRef },
  );

  // Load three.js and build the scene shortly before the section scrolls into view.
  useEffect(() => {
    const section = sectionRef.current;
    const host = hostRef.current;
    if (!section || !host) return;
    let cancelled = false;

    const load = async () => {
      setStatus('loading');
      try {
        const { createDessertScene } = await import('./signature-dish/cake-scene');
        if (cancelled) return;
        const scene = createDessertScene(host, pickQuality());
        sceneRef.current = scene;
        scene.setProgress(staticRef.current ? 1 : progressRef.current);
        scene.renderOnce();
        section.dataset.renderer = scene.softwareRendering ? 'software' : 'gpu';
        if (visibleRef.current && !staticRef.current) scene.start();
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('unsupported');
      }
    };

    const approach = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          approach.disconnect();
          void load();
        }
      },
      { rootMargin: '150% 0px' },
    );
    approach.observe(section);

    // Draw frames only while the section is actually on screen.
    const presence = new IntersectionObserver(([entry]) => {
      visibleRef.current = Boolean(entry?.isIntersecting);
      const scene = sceneRef.current;
      if (!scene || staticRef.current) return;
      if (visibleRef.current) scene.start();
      else scene.stop();
    });
    presence.observe(section);

    return () => {
      cancelled = true;
      approach.disconnect();
      presence.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  const photo = dishImage(
    `/media/dishes/${SIGNATURE_DESSERT.slug}-1100.webp`,
    '(min-width: 1024px) 40vw, 90vw',
  );

  return (
    <section
      ref={sectionRef}
      id="signature"
      aria-labelledby="signature-title"
      aria-describedby="signature-description"
      className="relative isolate overflow-hidden bg-charcoal-950 text-ivory"
      data-testid="signature-dessert"
      data-scene={status}
      data-active-step={DESSERT_STEPS[active]?.id}
    >
      {/* Pinned: exactly one screen tall. Static (reduced motion): grows with its content. */}
      <div
        className={cn('relative', staticMode ? 'lg:min-h-[100svh]' : 'h-[100svh] min-h-[26rem]')}
      >
        {/* Warm, low key light behind the dish. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_55%_at_50%_62%,rgb(217_104_67/0.22),transparent_70%)] lg:bg-[radial-gradient(ellipse_45%_60%_at_70%_60%,rgb(217_104_67/0.24),transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-1/3 bg-gradient-to-t from-charcoal-950 to-transparent"
        />
        <div
          ref={hostRef}
          className={cn(
            staticMode ? 'relative h-[60svh] lg:absolute lg:inset-0 lg:h-auto' : 'absolute inset-0',
          )}
        />

        {status === 'unsupported' && photo ? (
          <img
            src={photo.src}
            srcSet={photo.srcSet}
            sizes={photo.sizes}
            alt="The Ember Black Forest cake: three chocolate sponges, vanilla cream, ganache and a cherry"
            className="absolute top-1/2 right-[6%] hidden aspect-square w-[38%] -translate-y-1/2 rounded-full object-cover shadow-lift lg:block"
          />
        ) : null}

        <div
          className={cn(
            // The copy must fit one screen at any height: it is centred, but never pushed
            // above the top (safe), and clears the fixed header (4.5rem).
            'pointer-events-none relative container-page flex flex-col justify-between lg:justify-center-safe lg:gap-[clamp(1.25rem,4svh,2.5rem)]',
            staticMode
              ? 'gap-8 pb-14 lg:min-h-[100svh] lg:py-24'
              : 'h-full pt-24 pb-10 lg:pt-[6.5rem] lg:pb-10',
          )}
        >
          <div className="max-w-md">
            <p className="flex items-center gap-3 eyebrow text-ember-300">
              <span className="h-px w-8 bg-ember-400" aria-hidden="true" />
              Signature dessert
            </p>
            <h2 id="signature-title" className="mt-4 font-display text-display-fit text-balance">
              Built layer <span className="text-ember-300 italic">by layer.</span>
            </h2>
            <p
              id="signature-description"
              className={cn(
                'mt-4 max-w-sm text-base leading-relaxed text-ivory/75 max-sm:sr-only lg:text-lg',
                // On short screens the steps tell the story; the intro stays for screen readers.
                !staticMode && '[@media(max-height:800px)]:sr-only',
              )}
            >
              The {SIGNATURE_DESSERT.name}: three chocolate sponges, vanilla-bean cream, dark
              ganache and one glossy cherry.{' '}
              {staticMode ? 'Here is how we build it.' : 'Scroll to build one.'}
            </p>
          </div>

          <div className="max-w-md space-y-6">
            <ol className="space-y-3" aria-label={`How the ${SIGNATURE_DESSERT.name} is made`}>
              {DESSERT_STEPS.map((step, index) => {
                const current = staticMode || index === active;
                return (
                  <li
                    key={step.id}
                    aria-current={!staticMode && index === active ? 'step' : undefined}
                    className={cn(
                      'grid grid-cols-[2.25rem_1fr] gap-x-2 transition-colors duration-500',
                      current
                        ? 'text-ivory'
                        : // Phones, and very short desktop screens, show only the current step.
                          'text-ivory/60 max-lg:sr-only lg:[@media(max-height:640px)]:sr-only',
                    )}
                  >
                    <span
                      className={cn(
                        'font-display text-lg tabular-nums',
                        current ? 'text-ember-300' : 'text-ivory/60',
                      )}
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <h3 className="text-base font-semibold">{step.title}</h3>
                      <div
                        className={cn(
                          'grid transition-[grid-template-rows] duration-500 ease-out-expo',
                          current ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
                        )}
                      >
                        <p className="overflow-hidden text-sm leading-relaxed text-ivory/75">
                          {step.text}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            {staticMode ? null : (
              <span className="block h-px w-full max-w-xs bg-ivory/15" aria-hidden="true">
                <span
                  ref={barRef}
                  className="block h-full origin-left bg-ember-400"
                  style={{ transform: 'scaleX(0)' }}
                />
              </span>
            )}
            <Link
              to={`/menu/${SIGNATURE_DESSERT.slug}`}
              className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-full bg-ember-600 px-6 text-sm font-semibold text-white shadow-ember transition-colors hover:bg-ember-700 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ember-300"
            >
              Order the {SIGNATURE_DESSERT.name}{' '}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {staticMode ? null : (
          <p
            ref={hintRef}
            aria-hidden="true"
            className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-xs font-semibold tracking-[0.2em] text-ivory/70 uppercase lg:flex"
          >
            <ChevronsDown className="size-4 animate-bounce" /> Scroll to build
          </p>
        )}
      </div>
    </section>
  );
}

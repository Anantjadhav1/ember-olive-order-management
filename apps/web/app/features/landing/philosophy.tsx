import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useRef, useState } from 'react';
import { PHILOSOPHY } from '~/content/site';
import { editorialImage } from '~/lib/media';
import { cn } from '~/lib/utils';

/**
 * "Our story": three chapters scroll past a sticky image column (desktop). As each chapter
 * reaches the middle of the viewport its photograph wipes in, scrubbed to the scroll
 * position. The sticky column uses CSS position: sticky (no JS pinning), which keeps
 * layout stable and cheap. On small screens each chapter simply shows its own image.
 */
export function Philosophy() {
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      gsap.registerPlugin(ScrollTrigger);
      const mm = gsap.matchMedia();
      mm.add('(min-width: 1024px)', () => {
        const chapters = gsap.utils.toArray<HTMLElement>('[data-chapter]');
        const frames = gsap.utils.toArray<HTMLElement>('[data-chapter-frame]');
        const motionOk = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

        chapters.forEach((chapter, index) => {
          ScrollTrigger.create({
            trigger: chapter,
            start: 'top 55%',
            end: 'bottom 55%',
            onToggle: (self) => {
              if (self.isActive) setActive(index);
            },
          });
          const frame = frames[index];
          // Reduced motion: frames switch instantly via data-visible (see className below).
          if (index === 0 || !frame || !motionOk) return;
          gsap.fromTo(
            frame,
            { clipPath: 'inset(100% 0% 0% 0%)' },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              ease: 'none',
              scrollTrigger: { trigger: chapter, start: 'top 95%', end: 'top 45%', scrub: true },
            },
          );
          const image = frame.querySelector('img');
          if (image) {
            gsap.fromTo(
              image,
              { scale: 1.2 },
              {
                scale: 1,
                ease: 'none',
                scrollTrigger: { trigger: chapter, start: 'top 95%', end: 'top 25%', scrub: true },
              },
            );
          }
        });
      });
      return () => mm.revert();
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      id="story"
      aria-labelledby="story-title"
      className="scroll-mt-20 bg-ivory py-section"
    >
      <div className="container-page">
        <div className="mb-16 grid gap-8 lg:mb-24 lg:grid-cols-[1fr_1fr] lg:items-end">
          <div>
            <p className="mb-5 flex items-center gap-3 eyebrow text-ember-600" data-reveal>
              <span className="h-px w-8 bg-ember-400" aria-hidden="true" />
              Our story
            </p>
            <h2
              id="story-title"
              data-split-heading
              className="font-display text-display-xl text-balance"
            >
              Three rules, <span className="text-olive-500 italic">one fire.</span>
            </h2>
          </div>
          <p
            data-reveal
            className="max-w-md text-lg leading-relaxed text-charcoal-700 lg:justify-self-end"
          >
            EMBER &amp; OLIVE began with a borrowed wood oven and a stubborn idea: that delivery
            food can taste like it just left the hearth. Everything we cook still follows the same
            three rules.
          </p>
        </div>

        <div className="lg:grid lg:grid-cols-2 lg:gap-20">
          {/* Sticky image stack, desktop only */}
          <div className="relative hidden lg:block">
            <div className="sticky top-24 h-[calc(100vh-8rem)] max-h-[52rem] overflow-hidden rounded-2xl bg-charcoal-950 shadow-lift">
              {PHILOSOPHY.map((chapter, index) => {
                const image = editorialImage(chapter.image, '50vw');
                return (
                  <div
                    key={chapter.kicker}
                    data-chapter-frame
                    data-visible={index <= active}
                    className={cn(
                      'absolute inset-0 overflow-hidden',
                      index > 0 &&
                        '[clip-path:inset(100%_0_0_0)] motion-reduce:data-[visible=true]:[clip-path:inset(0)]',
                    )}
                    style={{ zIndex: index }}
                  >
                    <img
                      src={image.src}
                      srcSet={image.srcSet}
                      sizes={image.sizes}
                      alt={chapter.alt}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover"
                    />
                  </div>
                );
              })}
              <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between bg-gradient-to-t from-charcoal-950/80 to-transparent p-7 text-ivory">
                <p className="font-display text-display-md italic" aria-hidden="true">
                  {PHILOSOPHY[active]?.kicker}
                </p>
                <ol className="flex gap-2" aria-label="Story progress">
                  {PHILOSOPHY.map((chapter, index) => (
                    <li
                      key={chapter.kicker}
                      aria-current={index === active ? 'step' : undefined}
                      className={cn(
                        'h-1 rounded-full transition-all duration-500',
                        index === active ? 'w-10 bg-ember-400' : 'w-4 bg-ivory/40',
                      )}
                    >
                      <span className="sr-only">{chapter.kicker}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>

          <div className="space-y-20 lg:space-y-0">
            {PHILOSOPHY.map((chapter) => {
              const image = editorialImage(chapter.image, '92vw');
              return (
                <article
                  key={chapter.kicker}
                  data-chapter
                  className="flex flex-col justify-center lg:min-h-[80vh] lg:py-16"
                >
                  <div
                    data-image-reveal
                    className="mb-8 aspect-[4/3] overflow-hidden rounded-2xl lg:hidden"
                  >
                    <img
                      src={image.src}
                      srcSet={image.srcSet}
                      sizes={image.sizes}
                      alt={chapter.alt}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover"
                    />
                  </div>
                  <p className="mb-4 eyebrow text-olive-500" data-reveal>
                    {chapter.kicker}
                  </p>
                  <h3 data-split-heading className="font-display text-display-lg text-balance">
                    {chapter.title}
                  </h3>
                  <p
                    data-reveal
                    className="mt-6 max-w-lg text-lg leading-relaxed text-charcoal-700"
                  >
                    {chapter.body}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

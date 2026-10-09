import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import type { RefObject } from 'react';

/**
 * Scroll-driven motion for the landing page, powered by GSAP + ScrollTrigger.
 *
 * Sections opt in declaratively with data attributes:
 * - data-split-heading      heading lines rise out of a mask as they enter the viewport
 * - data-reveal             element fades and rises once
 * - data-reveal-group       direct children reveal with a stagger
 * - data-image-reveal       a clip-path wipe with a slow image settle
 * - data-parallax="0.2"     gentle vertical drift (desktop only)
 * - data-hero-media / data-hero-content   the hero recedes as the page scrolls
 *
 * Everything is created inside gsap.matchMedia(), so with prefers-reduced-motion the
 * callbacks never run and the content stays in its natural, fully visible state.
 * useGSAP reverts every tween, ScrollTrigger and SplitText on unmount (no leaks, no
 * duplicate triggers when React re-renders).
 *
 * The hero's first-paint reveal is CSS-only (see app.css) and is never touched here, so
 * GSAP and CSS never animate the same element.
 */
export function useLandingMotion(scope: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      gsap.registerPlugin(ScrollTrigger, SplitText);
      const mm = gsap.matchMedia();

      mm.add(
        {
          motionOk: '(prefers-reduced-motion: no-preference)',
          desktop: '(min-width: 1024px)',
        },
        (context) => {
          const { motionOk, desktop } = context.conditions as {
            motionOk: boolean;
            desktop: boolean;
          };
          if (!motionOk) return;

          // Hero recedes: media drifts and darkens, copy lifts away.
          const hero = document.querySelector<HTMLElement>('[data-hero]');
          if (hero) {
            gsap.to('[data-hero-media]', {
              yPercent: 18,
              scale: 1.06,
              ease: 'none',
              scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
            });
            gsap.to('[data-hero-content]', {
              yPercent: -12,
              autoAlpha: 0.15,
              ease: 'none',
              scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom 20%', scrub: true },
            });
          }

          gsap.utils.toArray<HTMLElement>('[data-split-heading]').forEach((heading) => {
            SplitText.create(heading, {
              type: 'lines',
              mask: 'lines',
              autoSplit: true,
              linesClass: 'split-line',
              onSplit(self) {
                return gsap.from(self.lines, {
                  yPercent: 110,
                  duration: 1.15,
                  ease: 'expo.out',
                  stagger: 0.08,
                  scrollTrigger: { trigger: heading, start: 'top 88%', once: true },
                });
              },
            });
          });

          gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((element) => {
            gsap.from(element, {
              y: 40,
              autoAlpha: 0,
              duration: 1.1,
              ease: 'expo.out',
              delay: Number(element.dataset.revealDelay ?? 0),
              scrollTrigger: { trigger: element, start: 'top 90%', once: true },
            });
          });

          gsap.utils.toArray<HTMLElement>('[data-reveal-group]').forEach((group) => {
            gsap.from(group.children, {
              y: 56,
              autoAlpha: 0,
              duration: 1.1,
              ease: 'expo.out',
              stagger: 0.12,
              scrollTrigger: { trigger: group, start: 'top 85%', once: true },
            });
          });

          gsap.utils.toArray<HTMLElement>('[data-image-reveal]').forEach((frame) => {
            const image = frame.querySelector('img');
            const timeline = gsap.timeline({
              scrollTrigger: { trigger: frame, start: 'top 88%', once: true },
            });
            timeline.from(frame, {
              clipPath: 'inset(100% 0% 0% 0%)',
              duration: 1.4,
              ease: 'expo.inOut',
            });
            if (image) timeline.from(image, { scale: 1.22, duration: 1.8, ease: 'expo.out' }, 0.1);
          });

          // Parallax only on larger screens: cheap transforms, no pinning on phones.
          if (desktop) {
            gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((element) => {
              const speed = Number(element.dataset.parallax ?? 0.15);
              gsap.fromTo(
                element,
                { yPercent: -speed * 40 },
                {
                  yPercent: speed * 40,
                  ease: 'none',
                  scrollTrigger: {
                    trigger: element.parentElement ?? element,
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: 0.6,
                  },
                },
              );
            });
          }
        },
      );

      return () => mm.revert();
    },
    { scope },
  );
}

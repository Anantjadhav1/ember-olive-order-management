import { INGREDIENTS } from '~/content/site';
import { editorialImage } from '~/lib/media';
import { cn } from '~/lib/utils';
import { SectionHeading } from './section-heading';

const OFFSETS = ['lg:mt-0', 'lg:mt-28', 'lg:mt-12'];
const SPEEDS = ['0.12', '0.28', '0.18'];

export function Ingredients() {
  return (
    <section aria-labelledby="ingredients-title" className="overflow-hidden bg-sand/60 py-section">
      <div className="container-page">
        <SectionHeading
          id="ingredients-title"
          eyebrow="Sourced, not shipped"
          title={
            <>
              Fewer ingredients. <span className="text-olive-500 italic">Better ones.</span>
            </>
          }
          description="We buy whole, cook from scratch and let the fire do the seasoning. Here is where the flavour starts."
          className="mb-16"
        />
        <ul className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {INGREDIENTS.map((ingredient, index) => {
            const image = editorialImage(
              ingredient.image,
              '(min-width: 1024px) 30vw, (min-width: 640px) 46vw, 92vw',
            );
            return (
              <li key={ingredient.title} className={cn('flex flex-col', OFFSETS[index])}>
                <div
                  data-image-reveal
                  className="relative aspect-[4/5] overflow-hidden rounded-2xl"
                >
                  <img
                    data-parallax={SPEEDS[index]}
                    src={image.src}
                    srcSet={image.srcSet}
                    sizes={image.sizes}
                    alt={ingredient.alt}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-x-0 -top-[10%] h-[120%] w-full object-cover"
                  />
                </div>
                <div className="mt-6 flex gap-4" data-reveal>
                  <span className="font-display text-display-sm text-ember-500 italic tabular-nums">
                    0{index + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-[1.6rem] leading-tight">{ingredient.title}</h3>
                    <p className="mt-2 text-charcoal-700">{ingredient.body}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

import { Quote } from 'lucide-react';
import { TESTIMONIALS } from '~/content/site';
import { editorialImage } from '~/lib/media';
import { SectionHeading } from './section-heading';

export function Testimonials() {
  const [lead, ...others] = TESTIMONIALS;
  const dining = editorialImage('friends-dining', '(min-width: 1024px) 40vw, 92vw');

  return (
    <section aria-labelledby="testimonials-title" className="bg-ivory pb-section">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading
            id="testimonials-title"
            eyebrow="Kind words"
            title={
              <>
                Notes from <span className="text-ember-600 italic">the table.</span>
              </>
            }
          />
          <p
            className="rounded-full border border-sand-400 px-4 py-2 text-xs font-semibold text-charcoal-600"
            data-reveal
          >
            Demo testimonials, written for this portfolio project
          </p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-12">
          {lead ? (
            <figure
              className="relative flex flex-col justify-between overflow-hidden rounded-2xl bg-charcoal-950 text-ivory lg:col-span-7"
              data-reveal
            >
              <img
                src={dining.src}
                srcSet={dining.srcSet}
                sizes={dining.sizes}
                alt=""
                loading="lazy"
                className="absolute inset-0 size-full object-cover opacity-30"
              />
              <div className="relative p-8 sm:p-12">
                <Quote className="size-10 text-ember-400" aria-hidden="true" />
                <blockquote className="mt-6 font-display text-display-md leading-snug text-balance">
                  “{lead.quote}”
                </blockquote>
              </div>
              <figcaption className="relative border-t border-ivory/15 p-8 text-sm sm:px-12">
                <span className="font-semibold">{lead.name}</span>
                <span className="text-ivory/65"> · {lead.detail}</span>
              </figcaption>
            </figure>
          ) : null}
          <div className="grid gap-6 lg:col-span-5" data-reveal-group>
            {others.map((testimonial) => (
              <figure
                key={testimonial.name}
                className="flex flex-col justify-between gap-8 rounded-2xl border border-sand-300 bg-paper p-8"
              >
                <blockquote className="font-display text-[1.45rem] leading-snug text-balance">
                  “{testimonial.quote}”
                </blockquote>
                <figcaption className="text-sm">
                  <span className="font-semibold">{testimonial.name}</span>
                  <span className="text-charcoal-600"> · {testimonial.detail}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

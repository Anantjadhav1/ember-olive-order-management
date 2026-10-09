import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { SITE } from '~/content/site';
import { editorialImage } from '~/lib/media';

export function Visit() {
  const room = editorialImage('bar-room', '(min-width: 1024px) 55vw, 100vw');
  return (
    <section
      id="visit"
      aria-labelledby="visit-title"
      className="scroll-mt-20 bg-charcoal-950 text-ivory"
    >
      <div className="grid lg:grid-cols-[1.15fr_1fr]">
        <div data-image-reveal className="relative min-h-[22rem] overflow-hidden lg:min-h-[44rem]">
          <img
            data-parallax="0.15"
            src={room.src}
            srcSet={room.srcSet}
            sizes={room.sizes}
            alt="The warmly lit bar and dining room"
            loading="lazy"
            decoding="async"
            className="absolute inset-x-0 -top-[8%] h-[116%] w-full object-cover"
          />
        </div>
        <div className="flex flex-col justify-center gap-10 px-[var(--spacing-gutter)] py-section lg:px-16">
          <div>
            <p className="mb-5 flex items-center gap-3 eyebrow text-ember-200" data-reveal>
              <span className="h-px w-8 bg-ember-300" aria-hidden="true" /> Visit the hearth
            </p>
            <h2
              id="visit-title"
              data-split-heading
              className="font-display text-display-lg text-balance"
            >
              Pull up a chair <span className="text-ember-300 italic">by the fire.</span>
            </h2>
            <p className="mt-4 text-sm text-ivory/60" data-reveal>
              Address, phone and hours are demo details for this project.
            </p>
          </div>

          <dl className="grid gap-8 sm:grid-cols-2" data-reveal-group>
            <div className="space-y-2">
              <dt className="flex items-center gap-2 eyebrow text-ivory/55">
                <MapPin className="size-4" aria-hidden="true" /> Address
              </dt>
              <dd className="leading-relaxed">
                {SITE.address.line1}
                <br />
                {SITE.address.city}, {SITE.address.state} {SITE.address.postalCode}
              </dd>
            </div>
            <div className="space-y-2">
              <dt className="flex items-center gap-2 eyebrow text-ivory/55">
                <Phone className="size-4" aria-hidden="true" /> Reservations
              </dt>
              <dd>
                <span className="block">{SITE.phone}</span>
                <a
                  href={`mailto:${SITE.email}`}
                  className="mt-1 inline-flex items-center gap-1.5 text-ember-200 hover:text-ember-100"
                >
                  <Mail className="size-4" aria-hidden="true" /> {SITE.email}
                </a>
              </dd>
            </div>
            <div className="space-y-3 sm:col-span-2">
              <dt className="flex items-center gap-2 eyebrow text-ivory/55">
                <Clock className="size-4" aria-hidden="true" /> Opening hours
              </dt>
              <dd>
                <table className="w-full text-left">
                  <caption className="sr-only">Opening hours</caption>
                  <tbody>
                    {SITE.hours.map((row) => (
                      <tr key={row.days} className="border-b border-ivory/10">
                        <th scope="row" className="py-3 font-normal text-ivory/80">
                          {row.days}
                        </th>
                        <td className="py-3 text-right font-display text-lg tabular-nums">
                          {row.time}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}

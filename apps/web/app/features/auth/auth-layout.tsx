import type * as React from 'react';
import { editorialImage } from '~/lib/media';

export function AuthLayout({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description: React.ReactNode;
  children: React.ReactNode;
}) {
  const image = editorialImage('plated-table', '(min-width: 1024px) 45vw, 0px');
  return (
    <div className="container-page grid min-h-[calc(100svh-4.5rem)] items-stretch gap-12 py-10 lg:grid-cols-[1fr_1fr] lg:py-14">
      <div className="mx-auto flex w-full max-w-md flex-col justify-center">
        <p className="eyebrow text-ember-600">{eyebrow}</p>
        <h1 className="mt-4 font-display text-display-lg text-balance">{title}</h1>
        <p className="mt-4 text-charcoal-700">{description}</p>
        <div className="mt-10">{children}</div>
      </div>
      <figure className="relative hidden overflow-hidden rounded-[2rem] bg-charcoal-950 lg:block">
        <img
          src={image.src}
          srcSet={image.srcSet}
          sizes={image.sizes}
          alt=""
          className="absolute inset-0 size-full object-cover opacity-90"
        />
        <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-charcoal-950/90 to-transparent p-10 text-ivory">
          <p className="font-display text-display-sm">
            “Every plate leaves the pass{' '}
            <span className="text-ember-300 italic">ready for the table.</span>”
          </p>
        </figcaption>
      </figure>
    </div>
  );
}

import type * as React from 'react';
import { cn } from '~/lib/utils';

interface SectionHeadingProps {
  id?: string;
  eyebrow: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  tone?: 'dark' | 'light';
  align?: 'left' | 'center';
  className?: string;
  as?: 'h2' | 'h3';
}

export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  tone = 'dark',
  align = 'left',
  className,
  as: Heading = 'h2',
}: SectionHeadingProps) {
  return (
    <div className={cn('max-w-3xl', align === 'center' && 'mx-auto text-center', className)}>
      <p
        className={cn(
          'mb-5 flex items-center gap-3 eyebrow',
          align === 'center' && 'justify-center',
          tone === 'dark' ? 'text-ember-600' : 'text-ember-200',
        )}
        data-reveal
      >
        <span
          className={cn('h-px w-8', tone === 'dark' ? 'bg-ember-400' : 'bg-ember-300')}
          aria-hidden="true"
        />
        {eyebrow}
      </p>
      <Heading
        id={id}
        data-split-heading
        className={cn(
          'font-display text-display-lg text-balance',
          tone === 'dark' ? 'text-charcoal-950' : 'text-ivory',
        )}
      >
        {title}
      </Heading>
      {description ? (
        <p
          data-reveal
          className={cn(
            'mt-6 max-w-xl text-lg leading-relaxed',
            align === 'center' && 'mx-auto',
            tone === 'dark' ? 'text-charcoal-700' : 'text-ivory/75',
          )}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}

import { cn } from '~/lib/utils';

/** The EMBER & OLIVE mark: a flame whose heart is an olive leaf. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('size-8', className)}>
      <path
        d="M16.4 2.5c.7 4 4.6 6.3 6.4 10 2.2 4.5.6 11-4.7 13.3-5.8 2.6-12.5-1.2-12.5-7.5 0-3.4 1.8-5.9 3.9-7.9-.1 2.1.5 4 2.2 5 .2-5.2 2.8-9.5 4.7-12.9Z"
        fill="var(--color-ember-400)"
      />
      <path
        d="M16 25.5c-3.2-2.3-4-6.3-1.9-9.6 1.1-1.7 2.8-2.8 4.6-3.3-.2 2-.9 3.8-2 5.4-.9 1.4-1.4 3-1.2 4.6.1.9.3 1.9.5 2.9Z"
        fill="var(--color-olive-500)"
      />
      <path
        d="M15.9 25.1c.6-3.6 1.6-7 2.9-10.1"
        fill="none"
        stroke="var(--color-ivory)"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Wordmark({
  className,
  tone = 'dark',
}: {
  className?: string;
  tone?: 'dark' | 'light';
}) {
  return (
    <span
      className={cn(
        'font-display text-[0.95rem] leading-none tracking-[0.04em] whitespace-nowrap xs:text-[1.05rem] sm:text-[1.15rem] sm:tracking-[0.08em]',
        tone === 'dark' ? 'text-charcoal-950' : 'text-ivory',
        className,
      )}
    >
      EMBER <span className="text-ember-400 italic">&amp;</span> OLIVE
    </span>
  );
}

export function Logo({
  className,
  tone = 'dark',
}: {
  className?: string;
  tone?: 'dark' | 'light';
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark className="size-7" />
      <Wordmark tone={tone} />
    </span>
  );
}

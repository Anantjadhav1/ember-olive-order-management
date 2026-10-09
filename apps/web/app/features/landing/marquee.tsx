const WORDS = [
  'Wood-fired',
  'Stone-milled',
  'Olive-pressed',
  'Slow-smoked',
  'Hand-torn',
  'Ember-kissed',
];

export function Marquee() {
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {WORDS.map((word) => (
        <li key={word} className="flex items-center">
          <span className="px-8 font-display text-[clamp(1.75rem,1.2rem+2.4vw,3.25rem)] leading-none italic">
            {word}
          </span>
          <svg viewBox="0 0 16 16" className="size-5 text-ember-400" aria-hidden="true">
            <path d="M8 0 9.8 6.2 16 8l-6.2 1.8L8 16l-1.8-6.2L0 8l6.2-1.8Z" fill="currentColor" />
          </svg>
        </li>
      ))}
    </ul>
  );

  return (
    <section
      aria-label="What we do"
      className="overflow-hidden border-y border-charcoal-800 bg-charcoal-950 py-7 text-ivory"
    >
      <div data-marquee className="flex w-max animate-marquee">
        {row(false)}
        {row(true)}
      </div>
    </section>
  );
}

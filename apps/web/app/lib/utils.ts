import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * tailwind-merge must know our custom theme tokens. Without this, a custom font size such
 * as `text-display-lg` is mistaken for a text colour and silently dropped when a real
 * colour class (e.g. `text-charcoal-950`) follows it.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'display-2xl',
            'display-xl',
            'display-lg',
            'display-fit',
            'display-md',
            'display-sm',
            'eyebrow',
          ],
        },
      ],
      shadow: [{ shadow: ['hairline', 'soft', 'lift', 'ember'] }],
      animate: [
        { animate: ['marquee', 'pulse-ring', 'rise-in', 'fade-up', 'fade-in', 'hero-cycle'] },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Pluralises a simple English noun: plural(2, 'dish') => '2 dishes'. */
export function plural(count: number, singular: string, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

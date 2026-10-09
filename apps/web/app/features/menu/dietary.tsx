import { Flame, Sprout, WheatOff } from 'lucide-react';
import { cn } from '~/lib/utils';

/**
 * The Indian food-labelling convention: a green square with a dot marks vegetarian food,
 * a brown square with a triangle marks non-vegetarian food.
 */
export function VegMark({ vegetarian, className }: { vegetarian: boolean; className?: string }) {
  return (
    <span
      role="img"
      aria-label={vegetarian ? 'Vegetarian' : 'Non-vegetarian'}
      title={vegetarian ? 'Vegetarian' : 'Non-vegetarian'}
      className={cn(
        'inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] border-[1.5px] bg-paper',
        vegetarian ? 'border-olive-500' : 'border-ember-700',
        className,
      )}
    >
      {vegetarian ? (
        <span className="size-2 rounded-full bg-olive-500" />
      ) : (
        <svg viewBox="0 0 10 10" className="size-2.5" aria-hidden="true">
          <path d="M5 1 9.2 8.6H.8Z" fill="var(--color-ember-700)" />
        </svg>
      )}
    </span>
  );
}

interface DietaryProps {
  isVegetarian: boolean;
  isVegan: boolean;
  isGlutenFree: boolean;
  spiceLevel: number;
  className?: string;
  size?: 'sm' | 'md';
}

export function DietaryTags({
  isVegan,
  isGlutenFree,
  spiceLevel,
  className,
  size = 'sm',
}: DietaryProps) {
  const chip = cn(
    'inline-flex items-center gap-1 rounded-full font-semibold',
    size === 'sm' ? 'px-2 py-0.5 text-[0.7rem]' : 'px-2.5 py-1 text-xs',
  );
  return (
    <ul
      className={cn('flex flex-wrap items-center gap-1.5', className)}
      aria-label="Dietary information"
    >
      {isVegan ? (
        <li className={cn(chip, 'bg-olive-50 text-olive-700')}>
          <Sprout className="size-3" aria-hidden="true" /> Vegan
        </li>
      ) : null}
      {isGlutenFree ? (
        <li className={cn(chip, 'bg-sand text-charcoal-800')}>
          <WheatOff className="size-3" aria-hidden="true" /> Gluten-free
        </li>
      ) : null}
      {spiceLevel > 0 ? (
        <li
          className={cn(chip, 'bg-ember-50 text-ember-700')}
          aria-label={`Spice level ${spiceLevel} of 3`}
        >
          {Array.from({ length: spiceLevel }, (_, index) => (
            <Flame key={index} className="size-3" aria-hidden="true" />
          ))}
          <span aria-hidden="true">{['', 'Mild', 'Medium', 'Hot'][spiceLevel]}</span>
        </li>
      ) : null}
    </ul>
  );
}

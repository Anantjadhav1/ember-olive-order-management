import { Minus, Plus, Trash2 } from 'lucide-react';
import { cn } from '~/lib/utils';

interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  label: string;
  size?: 'sm' | 'md';
  /** When true, decrementing from `min` asks to remove (shows a bin icon). */
  allowRemove?: boolean;
  className?: string;
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 20,
  label,
  size = 'md',
  allowRemove = false,
  className,
}: QuantityStepperProps) {
  const button = cn(
    'inline-flex items-center justify-center rounded-full text-charcoal-900 transition-colors hover:bg-sand disabled:opacity-40 disabled:hover:bg-transparent',
    size === 'sm' ? 'size-8' : 'size-10',
  );
  const atMin = value <= min;
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex items-center rounded-full border border-sand-400 bg-paper p-0.5',
        className,
      )}
    >
      <button
        type="button"
        className={button}
        onClick={() => onChange(value - 1)}
        disabled={atMin && !allowRemove}
        aria-label={atMin && allowRemove ? `Remove ${label}` : `Decrease ${label}`}
      >
        {atMin && allowRemove ? (
          <Trash2 className="size-4" aria-hidden="true" />
        ) : (
          <Minus className="size-4" aria-hidden="true" />
        )}
      </button>
      <output
        aria-live="polite"
        className={cn(
          'text-center font-semibold tabular-nums',
          size === 'sm' ? 'w-7 text-sm' : 'w-9',
        )}
      >
        {value}
      </output>
      <button
        type="button"
        className={button}
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={`Increase ${label}`}
      >
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

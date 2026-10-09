import type * as React from 'react';
import { cn } from '~/lib/utils';

export const fieldControlClass = cn(
  'w-full min-w-0 rounded-xl border border-input bg-paper px-4 text-[0.9375rem] text-charcoal-950',
  'shadow-[inset_0_1px_0_rgb(32_35_31/0.03)] placeholder:text-charcoal-500',
  'transition-[border-color,box-shadow] duration-200',
  'hover:border-sand-500 focus-visible:border-ember-500 focus-visible:ring-4 focus-visible:ring-ember-400/15 focus-visible:outline-none',
  'disabled:cursor-not-allowed disabled:bg-sand/50 disabled:opacity-70',
  'aria-invalid:border-destructive aria-invalid:ring-destructive/10',
);

export function Input({ className, type = 'text', ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(fieldControlClass, 'h-12', className)}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(fieldControlClass, 'min-h-24 resize-y py-3 leading-relaxed', className)}
      {...props}
    />
  );
}

export function NativeSelect({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select
        data-slot="native-select"
        className={cn(fieldControlClass, 'h-12 cursor-pointer appearance-none pr-10', className)}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-charcoal-600"
      >
        <path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </div>
  );
}

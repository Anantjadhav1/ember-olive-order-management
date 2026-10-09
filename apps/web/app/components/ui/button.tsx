import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { Slot } from 'radix-ui';
import type * as React from 'react';
import { cn } from '~/lib/utils';

export const buttonVariants = cva(
  [
    'group/button relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap',
    'rounded-full font-semibold tracking-[-0.01em] select-none',
    'transition-[background-color,color,box-shadow,transform,border-color] duration-200 ease-out-quart',
    'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring',
    'active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        primary: 'bg-charcoal-950 text-ivory shadow-soft hover:bg-charcoal-800',
        ember: 'bg-ember-600 text-white shadow-ember hover:bg-ember-700',
        olive: 'bg-olive-500 text-white hover:bg-olive-600',
        outline:
          'border border-charcoal-950/20 bg-transparent text-charcoal-950 hover:border-charcoal-950 hover:bg-charcoal-950 hover:text-ivory',
        'outline-light':
          'border border-ivory/40 bg-transparent text-ivory hover:border-ivory hover:bg-ivory hover:text-charcoal-950',
        subtle: 'bg-sand text-charcoal-950 hover:bg-sand-300',
        ghost: 'text-charcoal-950 hover:bg-charcoal-950/[0.06]',
        'ghost-light': 'text-ivory hover:bg-ivory/10',
        link: 'h-auto rounded-none px-0 text-ember-600 underline-offset-4 hover:underline',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
      },
      size: {
        sm: 'h-9 px-4 text-sm',
        md: 'h-11 px-5 text-sm',
        lg: 'h-13 px-7 text-base',
        xl: 'h-15 px-9 text-base',
        icon: 'size-11',
        'icon-sm': 'size-9',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          {children}
        </>
      )}
    </Comp>
  );
}

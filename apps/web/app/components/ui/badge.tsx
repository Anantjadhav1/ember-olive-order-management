import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';
import { cn } from '~/lib/utils';

export const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap [&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      tone: {
        neutral: 'border-sand-300 bg-sand/70 text-charcoal-800',
        dark: 'border-transparent bg-charcoal-950 text-ivory',
        ember: 'border-ember-200 bg-ember-50 text-ember-700',
        olive: 'border-olive-200 bg-olive-50 text-olive-700',
        info: 'border-[#c9d6e2] bg-[#eef3f7] text-info',
        warning: 'border-[#ead6a8] bg-[#fbf3e1] text-warning',
        progress: 'border-ember-200 bg-ember-50 text-ember-700',
        success: 'border-olive-200 bg-olive-50 text-success',
        danger: 'border-[#f0c4c0] bg-[#fdf0ef] text-destructive',
        glass: 'border-ivory/25 bg-charcoal-950/45 text-ivory backdrop-blur-sm',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export interface BadgeProps
  extends React.ComponentProps<'span'>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ tone }), className)} {...props} />;
}

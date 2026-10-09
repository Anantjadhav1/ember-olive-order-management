import { AlertTriangle, RotateCcw, SearchX } from 'lucide-react';
import type * as React from 'react';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { getErrorMessage } from '~/lib/api/errors';
import { cn } from '~/lib/utils';

interface StateProps {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

export function EmptyState({ title, description, action, icon, className }: StateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-4 rounded-2xl border border-dashed border-sand-400 bg-paper/60 px-6 py-14 text-center',
        className,
      )}
    >
      <div className="flex size-14 items-center justify-center rounded-full bg-sand text-charcoal-700">
        {icon ?? <SearchX className="size-6" aria-hidden="true" />}
      </div>
      <div className="max-w-md space-y-2">
        <h2 className="font-display text-display-sm">{title}</h2>
        {description ? (
          <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({
  error,
  title = 'We hit a snag',
  onRetry,
  className,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center gap-4 rounded-2xl border border-[#f0c4c0] bg-[#fdf5f4] px-6 py-12 text-center',
        className,
      )}
    >
      <div className="flex size-14 items-center justify-center rounded-full bg-[#fbe4e2] text-destructive">
        <AlertTriangle className="size-6" aria-hidden="true" />
      </div>
      <div className="max-w-md space-y-2">
        <h2 className="font-display text-display-sm">{title}</h2>
        <p className="text-sm leading-relaxed text-charcoal-700">{getErrorMessage(error)}</p>
      </div>
      {onRetry ? (
        <Button variant="outline" onClick={onRetry}>
          <RotateCcw aria-hidden="true" /> Try again
        </Button>
      ) : null}
    </div>
  );
}

export function InlineError({ message, id }: { message?: string; id?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-sm font-medium text-destructive">
      {message}
    </p>
  );
}

export function PageSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('container-page space-y-8 py-16', className)}
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-14 w-2/3 max-w-xl" />
      <div className="grid gap-6 md:grid-cols-3">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
    </div>
  );
}

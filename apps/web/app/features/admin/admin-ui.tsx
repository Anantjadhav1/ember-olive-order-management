import type * as React from 'react';
import { useRealtimeStatus } from '~/features/orders/realtime';
import { cn } from '~/lib/utils';

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-display-md">{title}</h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm text-charcoal-600">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Panel({
  title,
  description,
  actions,
  className,
  children,
}: {
  title?: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn('rounded-2xl border border-sand-300 bg-paper p-5 sm:p-6', className)}>
      {title ? (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">{title}</h2>
            {description ? <p className="mt-0.5 text-xs text-charcoal-600">{description}</p> : null}
          </div>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function LiveBadge({ className }: { className?: string }) {
  const status = useRealtimeStatus();
  const live = status === 'connected';
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold',
        live
          ? 'border-olive-200 bg-olive-50 text-olive-700'
          : 'border-sand-400 bg-sand/60 text-charcoal-700',
        className,
      )}
    >
      <span
        className={cn('size-2 rounded-full', live ? 'animate-pulse bg-olive-500' : 'bg-warning')}
        aria-hidden="true"
      />
      {live ? 'Live' : status === 'connecting' ? 'Connecting…' : 'Offline · polling'}
    </span>
  );
}

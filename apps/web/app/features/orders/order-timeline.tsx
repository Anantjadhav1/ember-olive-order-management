import { ORDER_FLOW, ORDER_STATUS_META, type OrderDetailDto } from '@ember-olive/shared';
import { Check, X } from 'lucide-react';
import { motion } from 'motion/react';
import { formatTime } from '~/lib/format';
import { cn } from '~/lib/utils';

const spring = { type: 'spring', stiffness: 70, damping: 18 } as const;

/**
 * The order's journey from PLACED to DELIVERED, built from the persisted status history.
 * Completed steps show their time; the current step pulses; a cancellation ends the line.
 * Vertical on phones, horizontal from the md breakpoint.
 */
export function OrderTimeline({
  order,
}: {
  order: Pick<OrderDetailDto, 'status' | 'statusHistory' | 'cancelReason'>;
}) {
  const reachedAt = new Map(order.statusHistory.map((event) => [event.toStatus, event.createdAt]));
  const cancelled = order.status === 'CANCELLED';
  const lastReached = Math.max(
    0,
    ...ORDER_FLOW.map((status, index) => (reachedAt.has(status) ? index : 0)),
  );
  const steps = cancelled ? ORDER_FLOW.slice(0, lastReached + 1) : ORDER_FLOW;
  const columns = steps.length + (cancelled ? 1 : 0);
  const progress = columns > 1 ? (cancelled ? 1 : lastReached / (columns - 1)) : 1;
  const fill = cancelled ? 'bg-destructive/60' : 'bg-olive-500';
  const inset = `${100 / (2 * columns)}%`;

  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="absolute top-4 bottom-4 left-[15px] w-0.5 bg-sand-300 md:hidden"
      >
        <motion.div
          className={cn('h-full w-full origin-top', fill)}
          initial={false}
          animate={{ scaleY: progress }}
          transition={spring}
        />
      </div>
      <div
        aria-hidden="true"
        className="absolute top-[15px] hidden h-0.5 bg-sand-300 md:block"
        style={{ left: inset, right: inset }}
      >
        <motion.div
          className={cn('h-full w-full origin-left', fill)}
          initial={false}
          animate={{ scaleX: progress }}
          transition={spring}
        />
      </div>

      <ol
        className="relative grid gap-6 md:[grid-template-columns:var(--timeline-columns)] md:gap-2"
        style={
          { '--timeline-columns': `repeat(${columns}, minmax(0, 1fr))` } as React.CSSProperties
        }
      >
        {steps.map((status, index) => {
          const time = reachedAt.get(status);
          const isCurrent = !cancelled && status === order.status;
          const done = Boolean(time) && !isCurrent;
          return (
            <li
              key={status}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex items-start gap-4 md:flex-col md:items-center md:text-center"
            >
              <motion.span
                initial={false}
                animate={{ scale: isCurrent ? 1.1 : 1 }}
                className={cn(
                  'relative z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors duration-500',
                  done && 'border-olive-500 bg-olive-500 text-white',
                  isCurrent && 'animate-pulse-ring border-ember-500 bg-ember-500 text-white',
                  !time && 'border-sand-400 bg-paper text-charcoal-500',
                )}
              >
                {done ? <Check className="size-4" aria-hidden="true" /> : index + 1}
              </motion.span>
              <div className="pt-1 md:pt-0">
                <p className={cn('text-sm font-semibold', !time && 'text-charcoal-500')}>
                  {ORDER_STATUS_META[status].customerTitle}
                </p>
                <p className="text-xs text-charcoal-600 tabular-nums">
                  {time ? formatTime(time) : 'Pending'}
                  <span className="sr-only">
                    {done ? ', completed' : isCurrent ? ', in progress' : ''}
                  </span>
                </p>
              </div>
            </li>
          );
        })}
        {cancelled ? (
          <li
            aria-current="step"
            className="flex items-start gap-4 md:flex-col md:items-center md:text-center"
          >
            <span className="relative z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-destructive bg-destructive text-white">
              <X className="size-4" aria-hidden="true" />
            </span>
            <div className="pt-1 md:pt-0">
              <p className="text-sm font-semibold text-destructive">Cancelled</p>
              {reachedAt.get('CANCELLED') ? (
                <p className="text-xs text-charcoal-600 tabular-nums">
                  {formatTime(reachedAt.get('CANCELLED')!)}
                </p>
              ) : null}
              {order.cancelReason ? (
                <p className="mt-1 max-w-56 text-xs text-charcoal-700">{order.cancelReason}</p>
              ) : null}
            </div>
          </li>
        ) : null}
      </ol>
    </div>
  );
}

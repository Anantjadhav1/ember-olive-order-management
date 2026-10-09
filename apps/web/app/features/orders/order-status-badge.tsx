import { ORDER_STATUS_META, type OrderStatus } from '@ember-olive/shared';
import { Badge } from '~/components/ui/badge';
import { cn } from '~/lib/utils';

const ACTIVE: OrderStatus[] = ['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY'];

export function OrderStatusBadge({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  const meta = ORDER_STATUS_META[status];
  return (
    <Badge tone={meta.tone} className={cn('gap-1.5', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'size-1.5 rounded-full bg-current',
          ACTIVE.includes(status) && 'animate-pulse',
        )}
      />
      {meta.label}
    </Badge>
  );
}

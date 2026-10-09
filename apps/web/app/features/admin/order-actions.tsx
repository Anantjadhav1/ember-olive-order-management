import { ORDER_STATUS_META, type OrderStatus } from '@ember-olive/shared';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Textarea } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { getErrorMessage } from '~/lib/api/errors';
import { cn } from '~/lib/utils';
import { useUpdateOrderStatus } from './api';

interface OrderActionsProps {
  orderNumber: string;
  /** Statuses the signed-in staff member may move this order to (from the API). */
  allowed: OrderStatus[];
  size?: 'sm' | 'md';
  /** Full-width primary action (kitchen tickets). */
  stretch?: boolean;
  className?: string;
}

/**
 * The next-step button plus "Cancel". Only transitions the API reported as allowed for
 * this user are offered; the API re-checks them anyway when the request arrives.
 */
export function OrderActions({
  orderNumber,
  allowed,
  size = 'md',
  stretch = false,
  className,
}: OrderActionsProps) {
  const update = useUpdateOrderStatus();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const next = allowed.find((status) => status !== 'CANCELLED');
  const canCancel = allowed.includes('CANCELLED');

  const run = (status: OrderStatus, note?: string) =>
    update.mutate(
      { orderNumber, status, note },
      {
        onSuccess: () => {
          toast.success(`${orderNumber} · ${ORDER_STATUS_META[status].label}`);
          setCancelOpen(false);
          setReason('');
        },
        onError: (error) =>
          toast.error('Could not update the order', { description: getErrorMessage(error) }),
      },
    );

  if (!next && !canCancel) return null;

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {next ? (
        <Button
          size={size === 'sm' ? 'sm' : 'md'}
          variant={next === 'CONFIRMED' ? 'ember' : 'primary'}
          className={stretch ? 'flex-1' : undefined}
          loading={update.isPending && update.variables?.status === next}
          disabled={update.isPending}
          onClick={() => run(next)}
        >
          {ORDER_STATUS_META[next].actionLabel}
        </Button>
      ) : null}
      {canCancel ? (
        <Button
          size={size === 'sm' ? 'sm' : 'md'}
          variant="ghost"
          className="text-destructive"
          aria-label={`Cancel order ${orderNumber}`}
          disabled={update.isPending}
          onClick={() => setCancelOpen(true)}
        >
          Cancel
        </Button>
      ) : null}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel {orderNumber}?</DialogTitle>
            <DialogDescription>
              The customer is notified immediately with the reason you give. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor={`cancel-reason-${orderNumber}`}>Reason shown to the customer</Label>
            <Textarea
              id={`cancel-reason-${orderNumber}`}
              value={reason}
              maxLength={255}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. We have run out of lamb tonight"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)}>
              Keep order
            </Button>
            <Button
              variant="destructive"
              loading={update.isPending}
              disabled={reason.trim().length < 3}
              onClick={() => run('CANCELLED', reason.trim())}
            >
              Cancel order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

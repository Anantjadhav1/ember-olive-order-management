import type { ApiData, OrderDetailDto } from '@ember-olive/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '~/components/ui/button';
import { RadioGroup, RadioGroupItem } from '~/components/ui/controls';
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
import { apiRequest } from '~/lib/api/client';
import { getErrorMessage } from '~/lib/api/errors';
import { queryKeys } from '~/lib/api/query-keys';

const REASONS = [
  'Ordered by mistake',
  'I want to change my order',
  'It will take too long',
  'Other',
];

interface CancelOrderDialogProps {
  orderNumber: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CancelOrderDialog({ orderNumber, open, onOpenChange }: CancelOrderDialogProps) {
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState(REASONS[0]!);
  const [details, setDetails] = useState('');
  const reason = choice === 'Other' ? details.trim() : choice;

  const cancel = useMutation({
    mutationFn: async () =>
      (
        await apiRequest<ApiData<OrderDetailDto>>(`/orders/${orderNumber}/cancel`, {
          method: 'POST',
          json: { reason },
        })
      ).data,
    onSuccess: (order) => {
      queryClient.setQueryData(queryKeys.orders.detail(order.orderNumber), order);
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      toast.success('Your order was cancelled', { description: 'Nothing will be charged.' });
      onOpenChange(false);
    },
    onError: (error) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.detail(orderNumber) });
      toast.error('Could not cancel the order', { description: getErrorMessage(error) });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel order {orderNumber}?</DialogTitle>
          <DialogDescription>
            You can cancel until the kitchen accepts your order. Tell us why, so we can do better.
          </DialogDescription>
        </DialogHeader>
        <RadioGroup value={choice} onValueChange={setChoice} aria-label="Reason for cancelling">
          {REASONS.map((option) => (
            <label
              key={option}
              className="flex cursor-pointer items-center gap-3 rounded-xl border border-sand-300 px-4 py-3 text-sm has-[[data-state=checked]]:border-charcoal-950"
            >
              <RadioGroupItem value={option} /> {option}
            </label>
          ))}
        </RadioGroup>
        {choice === 'Other' ? (
          <div className="space-y-2">
            <Label htmlFor="cancel-details">Tell us more</Label>
            <Textarea
              id="cancel-details"
              value={details}
              maxLength={255}
              onChange={(event) => setDetails(event.target.value)}
            />
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Keep my order
          </Button>
          <Button
            variant="destructive"
            loading={cancel.isPending}
            disabled={reason.length < 3}
            onClick={() => cancel.mutate()}
          >
            Cancel order
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { addressInputSchema, type AddressDto } from '@ember-olive/shared';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/controls';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Label } from '~/components/ui/label';
import { getErrorMessage } from '~/lib/api/errors';
import { applyServerErrors } from '~/lib/forms';
import { AddressFields } from './address-fields';
import { draftFromAddress, emptyAddress, useSaveAddress, type AddressDraft } from './addresses';

const formSchema = z.object({
  address: addressInputSchema.omit({ isDefault: true }),
  isDefault: z.boolean(),
});
type FormValues = z.input<typeof formSchema>;

interface AddressDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  address?: AddressDto | null;
  defaults?: Partial<AddressDraft>;
}

export function AddressDialog({ open, onOpenChange, address, defaults }: AddressDialogProps) {
  const save = useSaveAddress();
  const form = useForm<FormValues, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    values: address
      ? { address: draftFromAddress(address), isDefault: address.isDefault }
      : { address: emptyAddress(defaults), isDefault: false },
  });

  const isDefault = useWatch({ control: form.control, name: 'isDefault' });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await save.mutateAsync({
        id: address?.id,
        input: { ...values.address, isDefault: values.isDefault },
      });
      toast.success(address ? 'Address updated' : 'Address saved');
      onOpenChange(false);
    } catch (error) {
      const applied = applyServerErrors(error, form.setError, {
        label: 'address.label',
        recipientName: 'address.recipientName',
        phone: 'address.phone',
        line1: 'address.line1',
        line2: 'address.line2',
        city: 'address.city',
        state: 'address.state',
        postalCode: 'address.postalCode',
      });
      if (!applied) toast.error(getErrorMessage(error, 'Could not save the address.'));
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{address ? 'Edit address' : 'Add an address'}</DialogTitle>
          <DialogDescription>
            Riders see the recipient, phone and address on their delivery slip.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="space-y-6">
          <AddressFields form={form} idPrefix="address-dialog" />
          <div className="flex items-center gap-3">
            <Checkbox
              id="address-default"
              checked={isDefault}
              onCheckedChange={(checked) => form.setValue('isDefault', checked === true)}
            />
            <Label htmlFor="address-default" className="font-medium">
              Use as my default delivery address
            </Label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={form.formState.isSubmitting}>
              Save address
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

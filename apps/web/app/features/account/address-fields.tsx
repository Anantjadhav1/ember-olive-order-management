import type { FieldErrors, FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { controlA11y, Field } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import type { AddressDraft } from './addresses';

/** Address inputs for any form that keeps the address under an `address` key. */
export function AddressFields<T extends FieldValues, Output>({
  form,
  idPrefix,
}: {
  form: UseFormReturn<T, unknown, Output>;
  idPrefix: string;
}) {
  const errors = form.formState.errors.address as FieldErrors<AddressDraft> | undefined;
  const field = (name: keyof AddressDraft) => {
    const id = `${idPrefix}-${name}`;
    const error = errors?.[name]?.message;
    return {
      id,
      error,
      input: { ...controlA11y(id, error), ...form.register(`address.${name}` as Path<T>) },
    };
  };
  const label = field('label');
  const recipient = field('recipientName');
  const phone = field('phone');
  const line1 = field('line1');
  const line2 = field('line2');
  const city = field('city');
  const state = field('state');
  const postal = field('postalCode');

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field id={recipient.id} label="Recipient name" error={recipient.error}>
        <Input autoComplete="name" {...recipient.input} />
      </Field>
      <Field id={phone.id} label="Phone for the rider" error={phone.error}>
        <Input type="tel" inputMode="tel" autoComplete="tel" {...phone.input} />
      </Field>
      <Field id={line1.id} label="Street address" error={line1.error} className="sm:col-span-2">
        <Input autoComplete="address-line1" placeholder="Flat, building, street" {...line1.input} />
      </Field>
      <Field
        id={line2.id}
        label="Area or landmark"
        optional
        error={line2.error}
        className="sm:col-span-2"
      >
        <Input autoComplete="address-line2" {...line2.input} />
      </Field>
      <Field id={city.id} label="City" error={city.error}>
        <Input autoComplete="address-level2" {...city.input} />
      </Field>
      <Field id={state.id} label="State" error={state.error}>
        <Input autoComplete="address-level1" {...state.input} />
      </Field>
      <Field id={postal.id} label="PIN code" error={postal.error}>
        <Input inputMode="numeric" autoComplete="postal-code" {...postal.input} />
      </Field>
      <Field id={label.id} label="Save as" error={label.error} hint="e.g. Home, Work">
        <Input {...label.input} />
      </Field>
    </div>
  );
}

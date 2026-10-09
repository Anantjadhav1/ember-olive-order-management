import { zodResolver } from '@hookform/resolvers/zod';
import {
  passwordSchema,
  personNameSchema,
  phoneSchema,
  type AddressDto,
  type SessionDto,
  type UserDto,
} from '@ember-olive/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ErrorState } from '~/components/feedback/states';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { controlA11y, Field } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { Skeleton } from '~/components/ui/skeleton';
import { AddressDialog } from '~/features/account/address-dialog';
import { addressesQuery, useDeleteAddress, useSaveAddress } from '~/features/account/addresses';
import { useSession } from '~/features/auth/session';
import { apiSend, setCsrfToken } from '~/lib/api/client';
import { getErrorMessage } from '~/lib/api/errors';
import { queryKeys } from '~/lib/api/query-keys';
import { applyServerErrors } from '~/lib/forms';

export function meta() {
  return [{ title: 'Your profile · EMBER & OLIVE' }];
}

const profileSchema = z.object({
  fullName: personNameSchema,
  phone: z.union([z.literal(''), phoneSchema]),
});

function ProfileForm({ user }: { user: UserDto }) {
  const queryClient = useQueryClient();
  const form = useForm<z.input<typeof profileSchema>, unknown, z.output<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: user.fullName, phone: user.phone ?? '' },
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const updated = await apiSend<UserDto>('PATCH', '/users/me', {
        fullName: values.fullName,
        phone: values.phone || null,
      });
      queryClient.setQueryData<SessionDto>(queryKeys.session, (session) =>
        session ? { ...session, user: updated } : session,
      );
      form.reset({ fullName: updated.fullName, phone: updated.phone ?? '' });
      toast.success('Profile updated');
    } catch (error) {
      if (!applyServerErrors(error, form.setError)) toast.error(getErrorMessage(error));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <Field id="profile-name" label="Full name" error={errors.fullName?.message}>
        <Input
          {...controlA11y('profile-name', errors.fullName?.message)}
          autoComplete="name"
          {...form.register('fullName')}
        />
      </Field>
      <Field
        id="profile-email"
        label="Email"
        hint="Contact the restaurant to change your sign-in email."
      >
        <Input
          id="profile-email"
          value={user.email}
          readOnly
          disabled
          aria-describedby="profile-email-hint"
        />
      </Field>
      <Field id="profile-phone" label="Phone" optional error={errors.phone?.message}>
        <Input
          {...controlA11y('profile-phone', errors.phone?.message)}
          type="tel"
          autoComplete="tel"
          {...form.register('phone')}
        />
      </Field>
      <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
        Save changes
      </Button>
    </form>
  );
}

const passwordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    error: 'The passwords do not match',
    path: ['confirmPassword'],
  });

function PasswordForm() {
  const form = useForm<z.input<typeof passwordFormSchema>>({
    resolver: zodResolver(passwordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ currentPassword, newPassword }) => {
    try {
      const { csrfToken } = await apiSend<{ csrfToken: string }>('POST', '/users/me/password', {
        currentPassword,
        newPassword,
      });
      setCsrfToken(csrfToken);
      form.reset();
      toast.success('Password changed', { description: 'Any other devices have been signed out.' });
    } catch (error) {
      if (!applyServerErrors(error, form.setError)) toast.error(getErrorMessage(error));
    }
  });

  const field = (name: 'currentPassword' | 'newPassword' | 'confirmPassword', id: string) => ({
    ...controlA11y(id, errors[name]?.message),
    type: 'password',
    ...form.register(name),
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <Field id="current-password" label="Current password" error={errors.currentPassword?.message}>
        <Input autoComplete="current-password" {...field('currentPassword', 'current-password')} />
      </Field>
      <Field id="new-password" label="New password" error={errors.newPassword?.message}>
        <Input autoComplete="new-password" {...field('newPassword', 'new-password')} />
      </Field>
      <Field
        id="confirm-password"
        label="Confirm new password"
        error={errors.confirmPassword?.message}
      >
        <Input autoComplete="new-password" {...field('confirmPassword', 'confirm-password')} />
      </Field>
      <Button type="submit" variant="outline" loading={isSubmitting}>
        Change password
      </Button>
    </form>
  );
}

function AddressBook({ user }: { user: UserDto }) {
  const { data: addresses, isPending, isError, error, refetch } = useQuery(addressesQuery);
  const [editing, setEditing] = useState<AddressDto | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState<AddressDto | null>(null);
  const remove = useDeleteAddress();
  const save = useSaveAddress();

  const openEditor = (address: AddressDto | null) => {
    setEditing(address);
    setDialogOpen(true);
  };

  if (isPending) return <Skeleton className="h-40" />;
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />;

  return (
    <div className="space-y-4">
      {addresses.length === 0 ? (
        <p className="text-sm text-charcoal-600">
          No saved addresses yet. Add one to speed up checkout.
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {addresses.map((address) => (
            <li
              key={address.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-sand-300 bg-paper p-5"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <MapPin className="size-4 text-ember-500" aria-hidden="true" />
                  <span className="font-semibold">{address.label}</span>
                  {address.isDefault ? <Badge tone="olive">Default</Badge> : null}
                </div>
                <address className="text-sm leading-relaxed text-charcoal-700 not-italic">
                  {address.recipientName} · {address.phone}
                  <br />
                  {address.line1}
                  {address.line2 ? `, ${address.line2}` : ''}
                  <br />
                  {address.city}, {address.state} {address.postalCode}
                </address>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="subtle" onClick={() => openEditor(address)}>
                  <Pencil aria-hidden="true" /> Edit
                  <span className="sr-only"> {address.label}</span>
                </Button>
                {!address.isDefault ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={save.isPending && save.variables?.id === address.id}
                    onClick={() =>
                      save.mutate(
                        {
                          id: address.id,
                          input: { ...address, line2: address.line2 ?? undefined, isDefault: true },
                        },
                        {
                          onSuccess: () =>
                            toast.success(`${address.label} is now your default address`),
                          onError: (failure) => toast.error(getErrorMessage(failure)),
                        },
                      )
                    }
                  >
                    <Star aria-hidden="true" /> Make default
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setDeleting(address)}
                  className="text-destructive"
                >
                  <Trash2 aria-hidden="true" /> Delete
                  <span className="sr-only"> {address.label}</span>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Button variant="outline" onClick={() => openEditor(null)}>
        <Plus aria-hidden="true" /> Add an address
      </Button>
      <AddressDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        address={editing}
        defaults={{ recipientName: user.fullName, phone: user.phone ?? '' }}
      />
      <AlertDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this address?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deleting?.label}” will be removed from your address book. Past orders keep their own
              copy of the address.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!deleting) return;
                remove.mutate(deleting.id, {
                  onSuccess: () => toast.success('Address deleted'),
                  onError: (failure) => toast.error(getErrorMessage(failure)),
                });
              }}
            >
              Delete address
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function ProfilePage() {
  const { user } = useSession();
  if (!user) return <Skeleton className="h-96" />;
  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <section
        aria-labelledby="details-heading"
        className="space-y-6 rounded-2xl border border-sand-300 bg-paper p-6 sm:p-8"
      >
        <h2 id="details-heading" className="font-display text-display-sm">
          Personal details
        </h2>
        <ProfileForm user={user} />
      </section>
      <section
        aria-labelledby="password-heading"
        className="space-y-6 rounded-2xl border border-sand-300 bg-paper p-6 sm:p-8"
      >
        <h2 id="password-heading" className="font-display text-display-sm">
          Password
        </h2>
        <PasswordForm />
      </section>
      <section aria-labelledby="addresses-heading" className="space-y-6 lg:col-span-2">
        <h2 id="addresses-heading" className="font-display text-display-sm">
          Delivery addresses
        </h2>
        <AddressBook user={user} />
      </section>
    </div>
  );
}

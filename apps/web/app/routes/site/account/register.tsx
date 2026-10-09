import { zodResolver } from '@hookform/resolvers/zod';
import { emailSchema, passwordSchema, personNameSchema, phoneSchema } from '@ember-olive/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '~/components/ui/button';
import { controlA11y, Field } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { AuthLayout } from '~/features/auth/auth-layout';
import { redirectIfSignedIn, safeRedirect } from '~/features/auth/session';
import { useRegister } from '~/features/auth/use-auth';
import { getErrorMessage } from '~/lib/api/errors';
import { applyServerErrors } from '~/lib/forms';
import type { Route } from './+types/register';

export function meta() {
  return [{ title: 'Create an account · EMBER & OLIVE' }];
}

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  return redirectIfSignedIn(request);
}

/** Same rules as the API's registerSchema; the optional phone may be left blank in the form. */
const registerFormSchema = z.object({
  fullName: personNameSchema,
  email: emailSchema,
  phone: z.union([z.literal(''), phoneSchema]),
  password: passwordSchema,
});
type RegisterForm = z.input<typeof registerFormSchema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const registerAccount = useRegister();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<RegisterForm, unknown, z.output<typeof registerFormSchema>>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { fullName: '', email: '', phone: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const session = await registerAccount.mutateAsync({
        ...values,
        phone: values.phone || undefined,
      });
      toast.success(`Welcome to EMBER & OLIVE, ${session.user?.fullName.split(' ')[0]}.`);
      await navigate(safeRedirect(searchParams.get('redirect')), { replace: true });
    } catch (error) {
      if (!applyServerErrors(error, form.setError)) setFormError(getErrorMessage(error));
    }
  });

  return (
    <AuthLayout
      eyebrow="Join the table"
      title={
        <>
          Create your <span className="text-ember-600 italic">account.</span>
        </>
      }
      description="One account for faster checkout, saved addresses and live order tracking."
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {formError ? (
          <p
            role="alert"
            className="rounded-xl border border-[#f0c4c0] bg-[#fdf5f4] px-4 py-3 text-sm font-medium text-destructive"
          >
            {formError}
          </p>
        ) : null}
        <Field id="fullName" label="Full name" error={errors.fullName?.message}>
          <Input
            {...controlA11y('fullName', errors.fullName?.message)}
            autoComplete="name"
            {...form.register('fullName')}
          />
        </Field>
        <Field id="email" label="Email" error={errors.email?.message}>
          <Input
            {...controlA11y('email', errors.email?.message)}
            type="email"
            autoComplete="email"
            inputMode="email"
            {...form.register('email')}
          />
        </Field>
        <Field
          id="phone"
          label="Phone"
          optional
          error={errors.phone?.message}
          hint="Used only for delivery updates."
        >
          <Input
            {...controlA11y('phone', errors.phone?.message, 'Used only for delivery updates.')}
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            {...form.register('phone')}
          />
        </Field>
        <Field
          id="password"
          label="Password"
          error={errors.password?.message}
          hint="At least 8 characters, with a letter and a number."
        >
          <Input
            {...controlA11y(
              'password',
              errors.password?.message,
              'At least 8 characters, with a letter and a number.',
            )}
            type="password"
            autoComplete="new-password"
            {...form.register('password')}
          />
        </Field>
        <Button type="submit" variant="ember" size="lg" className="w-full" loading={isSubmitting}>
          Create account
        </Button>
        <p className="text-center text-sm text-charcoal-700">
          Already have an account?{' '}
          <Link
            to="/account/login"
            className="font-semibold text-ember-600 underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput } from '@ember-olive/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '~/components/ui/button';
import { controlA11y, Field } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { AuthLayout } from '~/features/auth/auth-layout';
import { redirectIfSignedIn, safeRedirect } from '~/features/auth/session';
import { useLogin } from '~/features/auth/use-auth';
import { getErrorMessage } from '~/lib/api/errors';
import { applyServerErrors } from '~/lib/forms';
import type { Route } from './+types/login';

export function meta() {
  return [{ title: 'Sign in · EMBER & OLIVE' }];
}

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  return redirectIfSignedIn(request);
}

const DEMO_ACCOUNTS = [
  { label: 'Customer', email: 'guest@ember-olive.test', password: 'EmberGuest#2026' },
  { label: 'Staff', email: 'staff@ember-olive.test', password: 'EmberStaff#2026' },
  { label: 'Admin', email: 'admin@ember-olive.test', password: 'EmberAdmin#2026' },
];
/** Demo logins are only shown in development, or when explicitly enabled for a demo build. */
const SHOW_DEMO = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_LOGINS === 'true';

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const login = useLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const session = await login.mutateAsync(values);
      toast.success(`Welcome back, ${session.user?.fullName.split(' ')[0] ?? 'friend'}.`);
      await navigate(safeRedirect(searchParams.get('redirect'), session.user?.role), {
        replace: true,
      });
    } catch (error) {
      if (!applyServerErrors(error, form.setError)) setFormError(getErrorMessage(error));
    }
  });

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title={
        <>
          Sign in to <span className="text-ember-600 italic">order.</span>
        </>
      }
      description="Track your orders, reuse saved addresses and check out in seconds."
    >
      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-5"
        aria-describedby={formError ? 'login-error' : undefined}
      >
        {formError ? (
          <p
            id="login-error"
            role="alert"
            className="rounded-xl border border-[#f0c4c0] bg-[#fdf5f4] px-4 py-3 text-sm font-medium text-destructive"
          >
            {formError}
          </p>
        ) : null}
        <Field id="email" label="Email" error={errors.email?.message}>
          <Input
            {...controlA11y('email', errors.email?.message)}
            type="email"
            autoComplete="email"
            inputMode="email"
            {...form.register('email')}
          />
        </Field>
        <Field id="password" label="Password" error={errors.password?.message}>
          <Input
            {...controlA11y('password', errors.password?.message)}
            type="password"
            autoComplete="current-password"
            {...form.register('password')}
          />
        </Field>
        <Button type="submit" variant="ember" size="lg" className="w-full" loading={isSubmitting}>
          Sign in
        </Button>
        <p className="text-center text-sm text-charcoal-700">
          New here?{' '}
          <Link
            to={`/account/register${searchParams.get('redirect') ? `?redirect=${encodeURIComponent(searchParams.get('redirect')!)}` : ''}`}
            className="font-semibold text-ember-600 underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </form>

      {SHOW_DEMO ? (
        <details className="mt-8 rounded-2xl border border-dashed border-sand-500 p-4 text-sm">
          <summary className="cursor-pointer font-semibold">
            Demo accounts (local development only)
          </summary>
          <ul className="mt-3 space-y-2">
            {DEMO_ACCOUNTS.map((account) => (
              <li key={account.email} className="flex items-center justify-between gap-3">
                <span>
                  <span className="font-semibold">{account.label}</span>
                  <span className="block text-xs text-charcoal-600">{account.email}</span>
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="subtle"
                  onClick={() => {
                    form.setValue('email', account.email);
                    form.setValue('password', account.password);
                  }}
                >
                  Use
                </Button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </AuthLayout>
  );
}

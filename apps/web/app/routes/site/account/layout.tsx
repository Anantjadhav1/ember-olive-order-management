import { NavLink, Outlet } from 'react-router';
import { PageSkeleton } from '~/components/feedback/states';
import { requireSession, useSession } from '~/features/auth/session';
import { cn } from '~/lib/utils';
import type { Route } from './+types/layout';

/** Every account page requires a signed-in user (checked again by the API on each call). */
export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  await requireSession(request);
  return null;
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
  return <PageSkeleton />;
}

const TABS = [
  { to: '/account/orders', label: 'Orders' },
  { to: '/account/profile', label: 'Profile & addresses' },
];

export default function AccountLayout() {
  const { user } = useSession();
  return (
    <div className="container-page py-12">
      <header className="mb-10 space-y-6">
        <div>
          <p className="eyebrow text-ember-600">My account</p>
          <h1 className="mt-3 font-display text-display-lg">
            Hello,{' '}
            <span className="text-olive-500 italic">
              {user?.fullName.split(' ')[0] ?? 'there'}.
            </span>
          </h1>
        </div>
        <nav aria-label="Account sections" className="border-b border-sand-300">
          <ul className="flex gap-6">
            {TABS.map((tab) => (
              <li key={tab.to}>
                <NavLink
                  to={tab.to}
                  className={({ isActive }) =>
                    cn(
                      'relative inline-flex pb-3 text-sm font-semibold transition-colors',
                      isActive
                        ? 'text-charcoal-950 after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-ember-500'
                        : 'text-charcoal-600 hover:text-charcoal-950',
                    )
                  }
                >
                  {tab.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <Outlet />
    </div>
  );
}

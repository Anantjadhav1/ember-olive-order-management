import {
  ChefHat,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Tags,
  UsersRound,
  UtensilsCrossed,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { Logo } from '~/components/brand/logo';
import { PageSkeleton } from '~/components/feedback/states';
import { Badge } from '~/components/ui/badge';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet';
import { LiveBadge } from '~/features/admin/admin-ui';
import { requireSession, useSession } from '~/features/auth/session';
import { useLogout } from '~/features/auth/use-logout';
import { cn } from '~/lib/utils';
import type { Route } from './+types/layout';

export function meta() {
  return [{ title: 'Operations · EMBER & OLIVE' }, { name: 'robots', content: 'noindex' }];
}

/** The whole workspace is for STAFF and ADMIN; the API enforces the same on every call. */
export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  await requireSession(request, ['STAFF', 'ADMIN']);
  return null;
}
clientLoader.hydrate = true as const;

export function HydrateFallback() {
  return <PageSkeleton />;
}

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true, adminOnly: false },
  { to: '/admin/orders', label: 'Orders', icon: ClipboardList, end: false, adminOnly: false },
  { to: '/admin/kitchen', label: 'Kitchen board', icon: ChefHat, end: false, adminOnly: false },
  { to: '/admin/menu', label: 'Menu', icon: UtensilsCrossed, end: false, adminOnly: false },
  { to: '/admin/categories', label: 'Categories', icon: Tags, end: false, adminOnly: true },
  { to: '/admin/team', label: 'Team', icon: UsersRound, end: false, adminOnly: true },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, isAdmin } = useSession();
  const logout = useLogout();
  return (
    <div className="flex h-full flex-col gap-8 p-5">
      <Link to="/admin" onClick={onNavigate} className="px-2 pt-1">
        <Logo tone="light" />
        <span className="mt-2 block text-[0.7rem] font-bold tracking-[0.2em] text-ivory/45 uppercase">
          Operations
        </span>
      </Link>
      <nav aria-label="Operations" className="flex-1">
        <ul className="space-y-1">
          {NAV.filter((item) => !item.adminOnly || isAdmin).map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                    isActive
                      ? 'bg-ivory text-charcoal-950'
                      : 'text-ivory/75 hover:bg-ivory/8 hover:text-ivory',
                  )
                }
              >
                <item.icon className="size-4.5" aria-hidden="true" />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="space-y-3 border-t border-ivory/10 pt-5">
        {user ? (
          <div className="px-2">
            <p className="truncate text-sm font-semibold text-ivory">{user.fullName}</p>
            <div className="mt-1 flex items-center gap-2">
              <Badge tone="glass">{user.role === 'ADMIN' ? 'Administrator' : 'Staff'}</Badge>
            </div>
          </div>
        ) : null}
        <Link
          to="/"
          className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-ivory/75 hover:bg-ivory/8 hover:text-ivory"
        >
          <ExternalLink className="size-4" aria-hidden="true" /> View storefront
        </Link>
        <button
          type="button"
          onClick={() => logout.mutate()}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-ivory/75 hover:bg-ivory/8 hover:text-ivory"
        >
          <LogOut className="size-4" aria-hidden="true" /> Sign out
        </button>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const [navOpen, setNavOpen] = useState(false);
  return (
    <div className="min-h-[100svh] bg-[#f3efe6]">
      <a
        href="#admin-main"
        className="fixed top-3 left-3 z-[100] -translate-y-24 rounded-full bg-charcoal-950 px-5 py-3 text-sm font-semibold text-ivory transition-transform focus:translate-y-0"
      >
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-charcoal-950 lg:block">
        <SidebarContent />
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-sand-300 bg-[#f3efe6]/90 px-4 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="inline-flex size-10 items-center justify-center rounded-full hover:bg-sand lg:hidden"
              aria-label="Open operations menu"
              onClick={() => setNavOpen(true)}
            >
              <MenuIcon className="size-5" aria-hidden="true" />
            </button>
            <p className="text-sm font-semibold text-charcoal-700">
              {new Intl.DateTimeFormat('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              }).format(new Date())}
            </p>
          </div>
          <LiveBadge />
        </header>
        <main id="admin-main" tabIndex={-1} className="px-4 py-8 outline-none sm:px-8">
          <Outlet />
        </main>
      </div>

      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" className="bg-charcoal-950 text-ivory">
          <SheetTitle className="sr-only">Operations navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Sections of the operations workspace
          </SheetDescription>
          <SidebarContent onNavigate={() => setNavOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}

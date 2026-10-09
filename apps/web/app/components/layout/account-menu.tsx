import { ChefHat, LogOut, Package, UserRound } from 'lucide-react';
import { Link } from 'react-router';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { useSession } from '~/features/auth/session';
import { useLogout } from '~/features/auth/use-logout';
import { cn } from '~/lib/utils';

export function AccountMenu({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const { user, isStaff } = useSession();
  const logout = useLogout();
  const linkTone =
    tone === 'dark'
      ? 'text-charcoal-950 hover:bg-charcoal-950/[0.06]'
      : 'text-ivory hover:bg-ivory/10';

  if (!user) {
    return (
      <Link
        to="/account/login"
        className={cn(
          'hidden h-11 items-center rounded-full px-4 text-sm font-semibold transition-colors sm:inline-flex',
          linkTone,
        )}
      >
        Sign in
      </Link>
    );
  }

  const initials = user.fullName
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'inline-flex h-11 items-center gap-2 rounded-full pr-3 pl-1.5 text-sm font-semibold transition-colors',
          linkTone,
        )}
        aria-label={`Account menu for ${user.fullName}`}
      >
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-olive-500 text-xs font-bold text-white">
          {initials}
        </span>
        <span className="hidden max-w-28 truncate md:inline">{user.fullName.split(' ')[0]}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <span className="block text-sm font-semibold text-charcoal-950">{user.fullName}</span>
          <span className="block truncate font-normal">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {isStaff ? (
          <DropdownMenuItem asChild>
            <Link to="/admin">
              <ChefHat aria-hidden="true" /> Operations dashboard
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem asChild>
          <Link to="/account/orders">
            <Package aria-hidden="true" /> My orders
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/account/profile">
            <UserRound aria-hidden="true" /> Profile &amp; addresses
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => logout.mutate()} disabled={logout.isPending}>
          <LogOut aria-hidden="true" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

import { Menu } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { Logo } from '~/components/brand/logo';
import { NAV_LINKS } from '~/content/site';
import { useScrolled } from '~/hooks/use-scrolled';
import { cn } from '~/lib/utils';
import { useAppDispatch } from '~/store';
import { setMobileNavOpen } from '~/store/ui-slice';
import { AccountMenu } from './account-menu';
import { CartButton } from './cart-button';
import { MobileNav } from './mobile-nav';
import { NotificationBell } from './notification-bell';

/**
 * `overlay` renders a transparent header over the landing hero that turns solid once the
 * page scrolls. Other pages get the solid header from the start.
 */
export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  const scrolled = useScrolled(48);
  const dispatch = useAppDispatch();
  const solid = !overlay || scrolled;
  const tone = solid ? 'dark' : 'light';

  return (
    <header
      // Its own view-transition layer: the header stays put while the page cross-fades.
      style={{ viewTransitionName: 'site-header' }}
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-[background-color,box-shadow,color] duration-500 ease-out-quart',
        solid
          ? 'bg-ivory/92 text-charcoal-950 shadow-[0_1px_0_var(--color-sand-300)] backdrop-blur-md'
          : 'bg-gradient-to-b from-charcoal-950/55 to-transparent text-ivory',
      )}
    >
      <div className="container-page flex h-[4.5rem] items-center justify-between gap-4">
        <Link
          to="/"
          viewTransition
          aria-label="EMBER & OLIVE, home"
          className="shrink-0 rounded-md"
        >
          <Logo tone={tone} />
        </Link>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  viewTransition
                  end={link.to === '/menu'}
                  className={({ isActive }) =>
                    cn(
                      'relative inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition-colors',
                      solid ? 'hover:bg-charcoal-950/[0.06]' : 'hover:bg-ivory/10',
                      isActive &&
                        link.to === '/menu' &&
                        'after:absolute after:inset-x-4 after:bottom-1.5 after:h-0.5 after:rounded-full after:bg-ember-400',
                    )
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* On phones these move into the menu sheet so the cart and menu buttons always fit. */}
          <div className="hidden items-center gap-1.5 sm:flex sm:gap-2">
            <NotificationBell tone={tone} />
            <AccountMenu tone={tone} />
          </div>
          <CartButton tone={tone} />
          <button
            type="button"
            className={cn(
              'inline-flex size-11 items-center justify-center rounded-full transition-colors lg:hidden',
              solid ? 'hover:bg-charcoal-950/[0.06]' : 'hover:bg-ivory/10',
            )}
            aria-label="Open menu"
            onClick={() => dispatch(setMobileNavOpen(true))}
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      <MobileNav />
    </header>
  );
}

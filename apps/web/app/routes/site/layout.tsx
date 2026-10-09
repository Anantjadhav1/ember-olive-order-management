import { Outlet, useLocation } from 'react-router';
import { SiteFooter } from '~/components/layout/site-footer';
import { SiteHeader } from '~/components/layout/site-header';
import { CartDrawer } from '~/features/cart/cart-drawer';
import { cn } from '~/lib/utils';

export default function SiteLayout() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  return (
    <>
      <SiteHeader overlay={isHome} />
      <main
        id="main"
        tabIndex={-1}
        className={cn('min-h-[70vh] outline-none', !isHome && 'pt-[4.5rem]')}
      >
        <Outlet />
      </main>
      <SiteFooter />
      <CartDrawer />
    </>
  );
}

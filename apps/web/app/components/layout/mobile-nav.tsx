import { ArrowUpRight, LogOut } from 'lucide-react';
import { Link } from 'react-router';
import { Logo } from '~/components/brand/logo';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet';
import { NAV_LINKS, SITE } from '~/content/site';
import { useSession } from '~/features/auth/session';
import { useLogout } from '~/features/auth/use-logout';
import { useAppDispatch, useAppSelector } from '~/store';
import { selectMobileNavOpen, setMobileNavOpen } from '~/store/ui-slice';

export function MobileNav() {
  const open = useAppSelector(selectMobileNavOpen);
  const dispatch = useAppDispatch();
  const { user, isStaff } = useSession();
  const logout = useLogout();
  const close = () => dispatch(setMobileNavOpen(false));

  const links = [
    ...NAV_LINKS,
    ...(user
      ? [
          { to: '/account/profile', label: 'My account' },
          ...(isStaff ? [{ to: '/admin', label: 'Operations' }] : []),
        ]
      : [{ to: '/account/login', label: 'Sign in' }]),
  ];

  return (
    <Sheet open={open} onOpenChange={(value) => dispatch(setMobileNavOpen(value))}>
      <SheetContent side="right" className="bg-charcoal-950 text-ivory">
        <div className="flex h-full flex-col px-6 pt-6 pb-8">
          <Logo tone="light" />
          <SheetTitle className="sr-only">Site navigation</SheetTitle>
          <SheetDescription className="sr-only">Links to every part of the site</SheetDescription>
          <nav aria-label="Mobile" className="mt-12 flex-1">
            <ul className="space-y-1">
              {links.map((link, index) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    onClick={close}
                    className="group flex items-baseline justify-between border-b border-ivory/10 py-4 font-display text-[2rem] leading-none text-ivory transition-colors hover:text-ember-300"
                  >
                    <span>
                      <span className="mr-3 align-top font-sans text-xs text-ivory/50 tabular-nums">
                        0{index + 1}
                      </span>
                      {link.label}
                    </span>
                    <ArrowUpRight
                      className="size-5 opacity-40 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {user ? (
            <button
              type="button"
              onClick={() => {
                close();
                logout.mutate();
              }}
              className="mb-6 inline-flex items-center gap-2 self-start rounded-full border border-ivory/25 px-4 py-2 text-sm font-semibold text-ivory transition-colors hover:bg-ivory/10"
            >
              <LogOut className="size-4" aria-hidden="true" /> Sign out
              <span className="sr-only"> of {user.email}</span>
            </button>
          ) : null}
          <p className="text-sm text-ivory/60">
            {SITE.address.line1}, {SITE.address.city} · <span className="italic">demo address</span>
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}

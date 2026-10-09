import { Link } from 'react-router';
import { LogoMark } from '~/components/brand/logo';
import { SITE } from '~/content/site';

const COLUMNS = [
  {
    title: 'Explore',
    links: [
      { to: '/menu', label: 'Full menu' },
      { to: '/menu?chefSpecial=true', label: 'Chef recommends' },
      { to: '/#story', label: 'Our story' },
      { to: '/#visit', label: 'Visit us' },
    ],
  },
  {
    title: 'Your account',
    links: [
      { to: '/account/login', label: 'Sign in' },
      { to: '/account/register', label: 'Create an account' },
      { to: '/account/orders', label: 'Order history' },
      { to: '/cart', label: 'Your cart' },
    ],
  },
];

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer
      className="grain overflow-hidden bg-charcoal-950 text-ivory"
      aria-labelledby="footer-heading"
    >
      <h2 id="footer-heading" className="sr-only">
        Footer
      </h2>
      <div className="relative z-10 container-page pt-20 pb-10">
        <div className="grid gap-14 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div className="max-w-sm space-y-5">
            <LogoMark className="size-10" />
            <p className="font-display text-display-sm text-ivory">
              Crafted with fire. <span className="text-ember-300 italic">Served with love.</span>
            </p>
            <p className="text-sm leading-relaxed text-ivory/65">{SITE.description}</p>
          </div>

          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h3 className="mb-5 eyebrow text-ivory/50">{column.title}</h3>
              <ul className="space-y-3">
                {column.links.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="text-[0.9375rem] text-ivory/85 transition-colors hover:text-ember-300"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div>
            <h3 className="mb-5 eyebrow text-ivory/50">
              Find us <span className="tracking-normal normal-case">(demo details)</span>
            </h3>
            <address className="space-y-1 text-[0.9375rem] leading-relaxed text-ivory/85 not-italic">
              <p>{SITE.address.line1}</p>
              <p>
                {SITE.address.city}, {SITE.address.state} {SITE.address.postalCode}
              </p>
              <p className="pt-2">
                <a href={`mailto:${SITE.email}`} className="hover:text-ember-300">
                  {SITE.email}
                </a>
              </p>
              <p>{SITE.phone}</p>
            </address>
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Social profiles (demo handles)">
              {SITE.socials.map((social) => (
                <li
                  key={social.label}
                  className="rounded-full border border-ivory/20 px-3 py-1 text-xs text-ivory/70"
                >
                  {social.label} · {social.handle}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p
          aria-hidden="true"
          className="mt-20 font-display text-[clamp(3.5rem,13vw,13rem)] leading-[0.8] tracking-[-0.045em] whitespace-nowrap text-ivory/[0.07] select-none"
        >
          EMBER <span className="italic">&amp;</span> OLIVE
        </p>

        <div className="mt-8 flex flex-col gap-3 border-t border-ivory/10 pt-6 text-xs text-ivory/55 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} EMBER &amp; OLIVE. A portfolio demonstration project.</p>
          <p>
            Prices in INR. Taxes and delivery are calculated at checkout. Payments are simulated.
          </p>
        </div>
      </div>
    </footer>
  );
}

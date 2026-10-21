import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { useEffect, useState } from 'react';
import {
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  type LinksFunction,
} from 'react-router';
import { Provider as ReduxProvider } from 'react-redux';
import frauncesUrl from '@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2?url';
import manropeUrl from '@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2?url';
import type { Route } from './+types/root';
import { LogoMark } from './components/brand/logo';
import { Button } from './components/ui/button';
import { Toaster } from './components/ui/toaster';
import { CartPersistence } from './features/cart/cart-persistence';
import { RealtimeBridge } from './features/orders/realtime';
import { useNonce } from './lib/nonce';
import { isApiError } from './lib/api/errors';
import { getQueryClient } from './lib/query-client';
import { makeStore } from './store';
import './app.css';

export const links: LinksFunction = () => [
  { rel: 'preload', href: manropeUrl, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'preload', href: frauncesUrl, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const nonce = useNonce();
  return (
    <html lang="en-IN">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#20231f" />
        <Meta />
        <Links />
      </head>
      <body>
        <a
          href="#main"
          className="fixed top-3 left-3 z-[100] -translate-y-24 rounded-full bg-charcoal-950 px-5 py-3 text-sm font-semibold text-ivory transition-transform focus:translate-y-0"
        >
          Skip to content
        </a>
        {children}
        <ScrollRestoration nonce={nonce} />
        <Scripts nonce={nonce} />
      </body>
    </html>
  );
}

export default function App() {
  // One store and query client per render tree: per request on the server, once in the browser.
  const [store] = useState(makeStore);
  const [queryClient] = useState(getQueryClient);

  // Marks the document as interactive (used by the end-to-end tests to avoid racing hydration).
  useEffect(() => {
    document.documentElement.dataset.hydrated = 'true';
  }, []);

  return (
    <ReduxProvider store={store}>
      <QueryClientProvider client={queryClient}>
        {/* Respect the OS "reduce motion" setting for every Motion component. */}
        <MotionConfig reducedMotion="user">
          <CartPersistence />
          <RealtimeBridge />
          <Outlet />
          <Toaster />
        </MotionConfig>
      </QueryClientProvider>
    </ReduxProvider>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let status = 500;
  let title = 'Something went wrong';
  let message = 'An unexpected error interrupted this page. Please try again in a moment.';

  if (isRouteErrorResponse(error)) {
    status = error.status;
    if (error.status === 404) {
      title = 'This table is empty';
      message = 'We could not find the page you were looking for. It may have moved off the menu.';
    } else {
      title = error.statusText || title;
    }
  } else if (isApiError(error)) {
    // API errors carry friendly, safe messages (e.g. the service is unreachable).
    status = error.status || 503;
    title = error.status === 0 || error.status >= 500 ? 'We can’t reach the kitchen' : title;
    message = error.message;
  } else if (import.meta.env.DEV && error instanceof Error) {
    message = error.message;
  }

  return (
    <main id="main" className="grid min-h-[100svh] place-items-center bg-ivory px-6 py-16">
      {/* Error pages have no route meta, so they name the document themselves. */}
      <title>{`${title} · EMBER & OLIVE`}</title>
      <div className="max-w-lg text-center">
        <LogoMark className="mx-auto size-12" />
        <p className="mt-8 eyebrow text-ember-600">Error {status}</p>
        <h1 className="mt-4 font-display text-display-lg text-balance">{title}</h1>
        <p className="mt-5 text-lg leading-relaxed text-charcoal-700">{message}</p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Button asChild variant="ember" size="lg">
            <Link to="/menu">Browse the menu</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/">Back home</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}

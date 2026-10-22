# Testing

Four layers, from fast and narrow to slow and end to end. Everything runs locally and in CI.

| Layer                    | Tools                                           | Where                      | Count |
| ------------------------ | ----------------------------------------------- | -------------------------- | ----- |
| Shared domain logic      | Vitest                                          | `packages/shared/test`     | 29    |
| API integration          | Vitest, Supertest, Socket.IO client, real MySQL | `apps/api/test`            | 81    |
| Web components and state | Vitest, React Testing Library, jsdom            | `apps/web/app/**/*.test.*` | 43    |
| End to end               | Playwright, axe-core                            | `e2e/`                     | 35    |

## Running the tests

MySQL must be running (`npm run db:local:start`, or `npm run db:up` with Docker). The tests use
the disposable `ember_olive_test` database, never your development data.

```bash
npm test                 # shared, API and web unit/integration tests
npm run test:e2e         # Playwright (builds the web app, starts API + web on 4100/4173)
npm run check            # format, lint, typecheck, unit tests and build, as CI does
```

Playwright downloads its own Chromium in CI (`npx playwright install --with-deps chromium`).
Locally you can use a browser you already have instead:

```bash
PLAYWRIGHT_CHANNEL=chrome npm run test:e2e
```

Failed E2E runs keep a trace, screenshot and error context in `test-results/`; open a trace with
`npx playwright show-trace test-results/<test>/trace.zip`.

## What each layer proves

**Shared (`packages/shared`).** Money conversion and rounding, order totals (discount before tax,
free-delivery threshold, minimum order), promo rules, and the order state machine: allowed
transitions and who may cancel at each step.

**API (`apps/api/test`).** Each file rebuilds the test database, then drives the real Express app:

- authentication: registration, login, generic errors, session regeneration, logout, rate limits
- RBAC on every back-office route (anonymous 401, customer 403, staff vs administrator)
- CSRF: origin checks and the synchronizer token on authenticated writes
- menu queries (filters, search escaping, pagination) and admin menu editing in transactions
- orders: server-side pricing, idempotency keys, unavailable items, promo codes, rollback when a
  step inside the order transaction fails
- status changes under row locks, cancellation rules, notifications
- dashboard analytics, including revenue hidden from staff
- team management and session revocation
- Socket.IO: cookie authentication, origin checks, room isolation (no events leak to other
  customers), payloads without personal data, sockets closed on sign-out and deactivation

**Web (`apps/web`).** The cart reducer, option and price calculation, the item customizer, the
order timeline, the login form's validation and error handling, the admin dish-form model,
chart helpers, order actions (cancel requires a reason), and the realtime bridge (status,
cache invalidation, staff-only announcements, session re-check when the server disconnects).

**End to end (`e2e/`).** Against the production build, with SSR, the CSP and the proxy in place:

- `customer-journey` – filter the menu, customise a dish, cart quote, sign in at checkout, place a
  demo order, then watch the tracking page change live when staff confirm it on the kitchen
  board in a second browser
- `permissions` – sign-in redirects that keep the destination, customers kept out of `/admin`,
  staff kept out of administrator pages, and the API refusing the same requests directly
- `admin-menu` – an administrator marks a dish sold out; the public page and the server-side
  quote both refuse it; then it is restored
- `accessibility` – axe (WCAG 2.2 A/AA) on public, customer and operations pages with zero
  serious or critical violations; a real 404; the skip link; no sideways scrolling at 375 px;
  with reduced motion, all content is visible without animation and Lenis never starts
- `signature-dessert` – the 3D scene loads, each scroll position shows the right chapter
  (forwards and backwards), the call to action opens the real dish, and with reduced motion the
  finished cake and every step are shown without pinning the page; on short screens
  (down to 600 px tall) the copy and its button still fit under the header
- `security` – nonce-based CSP with a fresh nonce per response and no violations, HttpOnly
  SameSite session cookie, no tokens in web storage, and API errors without internals

## Test data

`npm run db:reset` (and the E2E global setup, with `NODE_ENV=test`) drops every table, runs the
migrations and loads `database/seeds`. Demo accounts and promo codes are listed in the README;
they exist only for local development and testing.

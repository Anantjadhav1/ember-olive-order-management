# Architecture

EMBER & OLIVE is a TypeScript monorepo (npm workspaces) with three packages:

| Package           | Role                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------- |
| `packages/shared` | The single source of truth for money, pricing, order-status rules, Zod schemas and DTO types |
| `apps/api`        | Express 5 REST API (`/api/v1`) and Socket.IO, backed by MySQL                                |
| `apps/web`        | React Router 7 app with server-side rendering, plus its production server (`server.js`)      |

## System overview

```mermaid
flowchart LR
  subgraph Browser
    UI[React app<br/>Redux cart · TanStack Query]
    WS[Socket.IO client]
  end
  subgraph Web["Web server (apps/web/server.js)"]
    SSR[React Router SSR<br/>Helmet CSP with nonce]
    PROXY[Proxy /api and /socket.io]
  end
  subgraph API["API (apps/api)"]
    REST[Express routes<br/>Zod validation · RBAC · CSRF]
    SVC[Services<br/>pricing · order state machine]
    EVT[Domain events]
    IO[Socket.IO rooms<br/>user:id · staff]
  end
  DB[(MySQL<br/>data + sessions)]

  UI -- HTML, assets --> SSR
  UI -- "fetch /api/v1 (cookie)" --> PROXY
  WS -- "/socket.io (cookie)" --> PROXY
  SSR -- loaders --> REST
  PROXY --> REST
  PROXY --> IO
  REST --> SVC --> DB
  SVC -- after commit --> EVT --> IO
  REST -- sessions --> DB
```

The browser only ever talks to the web server's origin. The web server renders pages and
proxies `/api` and `/socket.io` to the API, so the session cookie stays first-party and no
cross-site cookies or CORS preflights are needed in production.

## Request lifecycle

```mermaid
sequenceDiagram
  participant B as Browser
  participant W as Web server
  participant A as API
  participant M as MySQL
  B->>W: POST /api/v1/orders (cookie, X-CSRF-Token)
  W->>A: proxied request
  A->>A: rate limit · session · load user · CSRF · Zod
  A->>M: BEGIN; re-price cart; lock promo; insert order, items, event, notification
  M-->>A: COMMIT
  A-->>B: 201 { data: order }
  A--)B: Socket.IO order:created (staff room)
```

1. **Rate limiting** per IP (stricter on sign-in and registration).
2. **Session**: the signed cookie's id is looked up in the MySQL `sessions` table.
3. **User loading**: the user is re-read on every request, so deactivation and role changes
   apply immediately.
4. **CSRF**: origin checks plus a synchronizer token on authenticated writes.
5. **Validation**: Zod schemas from `@ember-olive/shared`, the same ones the forms use.
6. **RBAC**: `requireAuth`, `requireStaff`, `requireAdmin` on routes.
7. **Services** run business rules inside transactions, then publish domain events.
8. **Errors** are mapped to one JSON shape `{ error: { code, message, details?, requestId } }`.

## Key design decisions

- **Money as integers.** All amounts are minor units (paise) in code and `DECIMAL(10,2)` in
  MySQL. The server always recalculates prices; client-side totals are only previews.
- **One state machine.** `ORDER_FLOW` and `allowedTransitions` in the shared package drive the
  API checks, the staff buttons and the customer timeline.
- **Snapshots.** Order lines store the dish name, options and prices at the time of ordering,
  so menu edits never change past orders.
- **Idempotent checkout.** Each order carries an idempotency key, unique per user, so a retried
  request returns the existing order instead of creating a duplicate.
- **Server-side sessions** instead of JWTs: they can be revoked instantly (sign-out, password
  change, deactivation) and nothing sensitive lives in browser storage.
- **Realtime as a hint.** Socket.IO events say _what_ changed; clients refetch over REST,
  where RBAC applies. Every page also polls, so realtime failing never breaks anything.
- **SSR where it matters.** Public pages (home, menu, dish) render on the server with
  prefetched data; account, checkout and back-office pages are client-rendered behind guards.

## Frontend structure

```
apps/web/app
  routes/site/...      customer pages (home, menu, dish, cart, checkout, tracking, account)
  routes/admin/...     operations pages (dashboard, orders, kitchen, menu, categories, team)
  features/...         feature modules: menu, cart, orders, auth, admin, landing
  components/ui        accessible primitives (Radix-based)
  store/               Redux Toolkit (cart, UI) with localStorage cart persistence
  lib/api              fetch client (CSRF), query keys, SSR fetcher
```

The landing page's motion (GSAP ScrollTrigger, Lenis, the three.js signature dessert) is
isolated in `features/landing` and loads lazily; every animation respects reduced motion.

## Data model

See [database.md](database.md) for the entity diagram, constraints and indexes.

# EMBER & OLIVE

**Crafted with fire. Served with love.**

EMBER & OLIVE is a full-stack restaurant ordering and order-management platform: a premium,
editorial customer site with a real cart, checkout and live order tracking, plus a separate
operations workspace where staff run the kitchen queue and administrators manage the menu
and analytics.

> Portfolio and education project. Restaurant contact details, testimonials and payments are
> clearly labelled demo content. No real payment is ever taken.

## Status

The project is built in seven checkpoints. This README grows with each one.

| Phase | Scope                                            | Status |
| ----- | ------------------------------------------------ | ------ |
| 1     | Foundation, design system, landing page, routing | ✅     |
| 2     | Express API, MySQL schema, auth and security     | ✅     |
| 3     | Menu, cart, checkout, order tracking             | ✅     |
| 4     | Staff and admin dashboards                       | ✅     |
| 5     | Motion polish and realtime updates               | ✅     |
| 6     | Testing, accessibility, hardening                | ✅     |
| 7     | CI, API docs (OpenAPI, Postman), deployment docs | ✅     |

## Technology

| Layer    | Choice                                                                                                |
| -------- | ----------------------------------------------------------------------------------------------------- |
| Web      | React 19, React Router 7 (framework mode, SSR), Vite 8, TypeScript 6                                  |
| Styling  | Tailwind CSS 4 design tokens, shadcn/ui-style components on Radix UI, Lucide icons                    |
| State    | Redux Toolkit (cart, UI), TanStack Query (server data)                                                |
| Forms    | React Hook Form + Zod (schemas shared with the API)                                                   |
| Motion   | GSAP + ScrollTrigger + SplitText (landing story), Motion for React (components), Lenis (landing only) |
| API      | Node.js, Express 5, `mysql2/promise`, Zod, Socket.IO, Helmet, express-rate-limit, Pino                |
| Database | MySQL 9.7 LTS (8.4 LTS compatible), SQL migrations                                                    |
| Testing  | Vitest, React Testing Library, Supertest, Playwright, Postman                                         |

## Repository layout

```
apps/web          React Router app (SSR) and its production server (server.js)
apps/api          Express API
packages/shared   Money, pricing, order-status rules, Zod schemas and DTO types (used by both)
database/         SQL migrations, seed data, Docker init scripts
scripts/media     Media manifest and download script (Unsplash-licensed photography)
docs/             Architecture, database, API, testing and deployment notes
```

## Getting started

Prerequisites: Node.js 22.12+ (Node 24 LTS recommended, see `.nvmrc`), npm 10+, and MySQL
9.7 LTS or 8.4 LTS.

```bash
npm install
cp .env.example .env        # then set SESSION_SECRET (see the comment in the file)
```

### 1. Start MySQL (choose one)

**Portable MySQL, no Docker and no admin rights** (used to build this project on Windows):

1. Download the official "Windows (x86, 64-bit), ZIP Archive" from
   <https://dev.mysql.com/downloads/mysql/> (for example `mysql-9.7.2-winx64.zip`) and extract it
   into `.local/mysql/` (the whole `.local/` folder is gitignored).
2. Run `npm run db:local:init` once. It creates a data directory, secures `root` with
   `MYSQL_ROOT_PASSWORD`, and creates the `ember` user plus the `ember_olive` and
   `ember_olive_test` databases from your `.env`. MySQL listens on `127.0.0.1:3307` only.
3. Later sessions: `npm run db:local:start`, `npm run db:local:stop`, `npm run db:local:status`.
   If background processes get closed on your machine, keep `npm run db:local:run` open in its
   own terminal instead (it runs MySQL in the foreground; Ctrl+C stops it cleanly).

**Docker:** `npm run db:up` starts MySQL 9.7 on port 3307 with the same users and databases.

### 2. Create the schema and demo data, then run the app

```bash
npm run db:migrate          # versioned SQL migrations
npm run db:seed             # demo users, 49 dishes, promo codes and ~30 days of orders
npm run dev                 # API on :4000, web on http://localhost:5173
```

## Demo accounts

> **Local development only.** These credentials are published in this repository. Never seed
> them into a production database or reuse them anywhere real.

| Role          | Email                    | Password          |
| ------------- | ------------------------ | ----------------- |
| Administrator | `admin@ember-olive.test` | `EmberAdmin#2026` |
| Staff         | `staff@ember-olive.test` | `EmberStaff#2026` |
| Customer      | `guest@ember-olive.test` | `EmberGuest#2026` |

More demo customers are listed in [`database/seeds/users.json`](database/seeds/users.json).
Promo codes to try: `WELCOME10`, `EMBER100`, and `FIREFRIDAY` (expired on purpose).

## Live updates and motion

- **Realtime.** Signed-in browsers hold a Socket.IO connection authenticated by the session
  cookie. New orders appear on the kitchen board and staff dashboards instantly, and customers
  see their tracking page move as the kitchen works. If the connection drops, pages fall back
  to polling and show "Offline · polling". Details: [docs/api.md](docs/api.md#realtime-socketio).
- **Motion.** The landing page uses GSAP ScrollTrigger and SplitText with Lenis smooth
  scrolling (desktop pointers only); components use Motion for React; route changes use the
  View Transitions API, so a dish photo morphs from its menu card into the dish page.
- **Signature dessert.** A pinned, scroll-scrubbed three.js scene builds the Ember Black Forest
  layer by layer: the sponge slides onto the plate, cream is poured and spread, more layers and
  glossy ganache drips follow, a cherry drops and bounces, then the cake turns in warm light and
  a slice slides out. Scrolling back takes it apart again. three.js loads only when the section
  approaches and draws only while it is on screen.
- **Reduced motion.** With `prefers-reduced-motion: reduce`, smooth scrolling, scroll
  animations, view transitions and the hero slideshow are switched off and content is shown
  in its final state. The signature dessert is not pinned: the finished cake is drawn once and
  every step is listed.

## Operations workspace (`/admin`)

Staff and administrators sign in with the accounts above and land on `/admin`.

| Page          | Staff                                       | Administrator                                        |
| ------------- | ------------------------------------------- | ---------------------------------------------------- |
| Dashboard     | live counts, orders per day, popular dishes | the same, plus revenue and average order value       |
| Orders        | filter, search and advance any order        | the same                                             |
| Kitchen board | one column per stage, slow tickets flagged  | the same                                             |
| Menu          | mark dishes sold out or available again     | create, edit, archive and restore dishes and options |
| Categories    | –                                           | create, edit, hide and delete empty categories       |
| Team          | –                                           | change roles, deactivate accounts                    |

Every rule is enforced by the API: hidden buttons are only a convenience. Status changes
follow the order flow (`PLACED → CONFIRMED → PREPARING → READY → OUT_FOR_DELIVERY →
DELIVERED`), and cancelling requires a reason that the customer sees.

## Useful scripts

| Command                           | What it does                                             |
| --------------------------------- | -------------------------------------------------------- |
| `npm run dev`                     | API and web dev servers together                         |
| `npm run build`                   | Production builds (shared → api → web)                   |
| `npm run typecheck`               | TypeScript in every workspace                            |
| `npm run lint` / `npm run format` | ESLint / Prettier                                        |
| `npm test`                        | Unit and integration tests in every workspace            |
| `npm run test:e2e`                | Playwright end-to-end, accessibility and security checks |
| `npm run check`                   | Everything above, as CI runs it                          |
| `npm run db:migrate` / `db:seed`  | Apply migrations / load the demo dataset                 |
| `npm run db:reset`                | Drop, migrate and seed (never in production)             |
| `npm run docs:openapi`            | Regenerate `docs/openapi.json` from the Zod schemas      |

## Documentation

- [Architecture](docs/architecture.md)
- [API reference](docs/api.md), [OpenAPI 3.1](docs/openapi.json) (also served at `/api/v1/openapi.json`) and a [Postman collection](postman/)
- [Testing](docs/testing.md)
- [Security](docs/security.md)
- [Database design](docs/database.md)
- [Deployment](docs/deployment.md)
- [Demo walkthrough](docs/demo-walkthrough.md)
- [Media credits](docs/media-credits.md)

## Credits

Photography is from Unsplash under the Unsplash License. See
[docs/media-credits.md](docs/media-credits.md) for sources and for the hero-video decision.

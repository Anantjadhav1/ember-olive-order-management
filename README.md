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
| 2     | Express API, MySQL schema, auth and security     | ⏳     |
| 3     | Menu, cart, checkout, order tracking             | ⏳     |
| 4     | Staff and admin dashboards                       | ⏳     |
| 5     | Motion polish and realtime updates               | ⏳     |
| 6     | Testing, accessibility, hardening                | ⏳     |
| 7     | Docker, CI, documentation                        | ⏳     |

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
9.7 or 8.4 (via Docker or a local install).

```bash
npm install
cp .env.example .env        # then set SESSION_SECRET and your database credentials
npm run db:up               # starts MySQL in Docker on port 3307
npm run dev                 # API on :4000, web on http://localhost:5173
```

## Useful scripts

| Command                           | What it does                                  |
| --------------------------------- | --------------------------------------------- |
| `npm run dev`                     | API and web dev servers together              |
| `npm run build`                   | Production builds (shared → api → web)        |
| `npm run typecheck`               | TypeScript in every workspace                 |
| `npm run lint` / `npm run format` | ESLint / Prettier                             |
| `npm test`                        | Unit and integration tests in every workspace |
| `npm run check`                   | Everything above, as CI runs it               |

## Credits

Photography is from Unsplash under the Unsplash License. See
[docs/media-credits.md](docs/media-credits.md) for sources and for the hero-video decision.

# Deployment

EMBER & OLIVE runs as two Node.js processes (the API and the web server) in front of one MySQL
database. No container runtime is required.

## Requirements

- Node.js 24 LTS (see `.nvmrc`) and npm 11
- MySQL 9.7 LTS or 8.4 LTS, with a database and a user that owns it
- A reverse proxy that terminates HTTPS (nginx, Caddy, IIS, or a platform load balancer)

## 1. Configure

Copy `.env.example` to `.env` on the server (or set the same variables in your process
manager) and change at least:

| Variable                                                  | Production value                                                     |
| --------------------------------------------------------- | -------------------------------------------------------------------- |
| `NODE_ENV`                                                | `production`                                                         |
| `SESSION_SECRET`                                          | 32+ random characters; the API refuses to start with the placeholder |
| `COOKIE_SECURE`                                           | `true` (cookies only over HTTPS)                                     |
| `WEB_ORIGIN`                                              | the public site origin, e.g. `https://order.example.com`             |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | your MySQL connection                                                |
| `API_HOST` / `API_PORT`                                   | keep the API on `127.0.0.1` so only the web server can reach it      |
| `WEB_HOST` / `WEB_PORT`                                   | where the web server listens (behind the proxy)                      |
| `API_INTERNAL_URL`                                        | how the web server reaches the API, e.g. `http://127.0.0.1:4000`     |
| `TRUST_PROXY`                                             | number of proxies in front (usually `1`) so rate limits see real IPs |
| `FORCE_HTTPS`                                             | `true` to send HSTS and upgrade insecure requests                    |

Generate a secret with:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

## 2. Build

```bash
npm ci
npm run build
```

This compiles `packages/shared`, `apps/api` (to `apps/api/dist`) and `apps/web` (to
`apps/web/build`).

## 3. Database

Create the schema with the compiled migrator:

```bash
npm run db:migrate:prod -w @ember-olive/api
```

Migrations are plain SQL files in `database/migrations`, applied once each and recorded with a
checksum in `schema_migrations`. **Do not run `db:seed` or `db:reset` in production**: the seed
contains public demo accounts (both commands refuse to run with `NODE_ENV=production`).
Create the first administrator by registering an account and promoting it in SQL:

```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'you@example.com';
```

Back up with `mysqldump --single-transaction` (see [database.md](database.md)).

## 4. Run

```bash
npm start
```

starts both processes (`apps/api/dist/server.js` and `apps/web/server.js`). In production, run
them under a process manager so they restart on failure and on boot, for example PM2:

```bash
npx pm2 start apps/api/dist/server.js --name ember-api
npx pm2 start apps/web/server.js --name ember-web
```

or as systemd units / Windows services. Both handle `SIGTERM` gracefully (sockets, HTTP server,
then the database pool).

## 5. Reverse proxy

Point the public hostname at the **web server** only; it proxies `/api` and `/socket.io` to the
API. Allow WebSocket upgrades. A minimal nginx site:

```nginx
server {
  listen 443 ssl http2;
  server_name order.example.com;
  # ssl_certificate ... ;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
  }
}
```

## 6. Verify

- `GET https://order.example.com/api/v1/health` returns `{"data":{"status":"ok","database":"up",...}}`.
- Sign in, place an order, and open the kitchen board in another browser: the order should
  appear without a refresh (the badge reads "Live").
- Response headers include `Content-Security-Policy` with a nonce and `Strict-Transport-Security`.

## Scaling notes

The app is designed for a single API process. To run several, add the Socket.IO Redis adapter
and a shared rate-limit store; sessions already live in MySQL and work across instances.

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request: format check, lint, typecheck,
unit and API tests against a MySQL 8.4 service, the production build, a production dependency
audit, and the Playwright end-to-end suite (with its report uploaded on failure).

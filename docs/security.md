# Security

EMBER & OLIVE is a portfolio project, but it is built the way a production ordering system
should be. This page lists the controls and the risks that were consciously accepted.

## Controls

| Area            | Control                                                                                                                                            |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sessions        | Server-side sessions in MySQL; opaque, signed id in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production); id regenerated at sign-in       |
| Passwords       | argon2id with OWASP parameters; generic login errors; unknown emails still spend hashing time                                                      |
| Authorization   | RBAC middleware on every route, checked against the user loaded from the database on each request (role or deactivation changes apply immediately) |
| Revocation      | Password changes and administrator access changes delete the user's sessions and close their sockets                                               |
| CSRF            | Origin / `Sec-Fetch-Site` checks plus a synchronizer token (`X-CSRF-Token`) on authenticated writes                                                |
| Input           | Zod validation on every body, query and parameter; 100 KB JSON limit; parameterized SQL only; ORDER BY from allowlists; LIKE wildcards escaped     |
| Money           | Prices and totals recalculated on the server inside the order transaction; client prices ignored; idempotency keys prevent duplicate orders        |
| Rate limiting   | Sign-in and registration limited per IP; a global per-IP limit on the API                                                                          |
| Headers         | Helmet on the API (`default-src 'none'`); nonce-based CSP, `frame-ancestors 'none'`, `nosniff` on the web server; no `X-Powered-By`                |
| Realtime        | Cookie-authenticated Socket.IO, origin check on the handshake, per-user rooms, no personal data in events, 4 KB message cap                        |
| Errors and logs | One JSON error shape with a request id; unexpected errors are logged in full but reported generically; Pino redacts cookies, tokens and passwords  |
| Payments        | Demo checkout only: cash or card on delivery. No card numbers, CVVs or bank details are ever requested or stored                                   |
| Secrets         | `.env` files are gitignored; `.env.example` holds placeholders; the API refuses to start in production with the placeholder session secret         |

The end-to-end and API suites check these behaviours; see [testing.md](testing.md).

## Accepted risks

- **`braces` advisory (GHSA-vfj7-8cjw-p6xm, high).** `npm audit` reports it through
  `http-proxy-middleware → micromatch → braces`, used by the web server's API proxy. No patched
  `braces` release exists. The issue is a stack-exhaustion DoS triggered by deeply nested
  **glob patterns**. Here the only patterns are the literal paths `['/api', '/socket.io']`, fixed
  in `apps/web/server.js`, and `http-proxy-middleware` matches plain paths by prefix without
  calling micromatch. Request URLs are inputs, never patterns, so the advisory is not reachable.
  Revisit when a patched release appears.
- **Demo credentials.** The seeded accounts and passwords are public in this repository on
  purpose. They are for local development and CI only and must never be seeded into a real
  database.
- **Single API process for realtime.** Socket.IO rooms live in memory. Running several API
  instances would need the Socket.IO Redis adapter (and a shared rate-limit store).
- **Per-IP rate limits.** Behind a shared NAT many users share one IP. A production deployment
  would add per-account throttling for sign-in.

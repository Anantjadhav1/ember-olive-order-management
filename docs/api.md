# API reference

Base URL: `/api/v1` (the web app proxies it, so browsers call the same origin).

Machine-readable: [`openapi.json`](openapi.json) (OpenAPI 3.1, generated from the same Zod
schemas the API validates with; also served at `GET /api/v1/openapi.json`). A runnable
[Postman collection](../postman/) walks the customer, staff and admin journeys.

## Conventions

- **Success:** `{ "data": … }`; paginated lists add `"meta": { page, pageSize, total, totalPages }`.
- **Errors:** `{ "error": { "code", "message", "details"?: [{ path, message }], "requestId" } }`.
- **Money:** integers in minor units (paise). `34900` = ₹349.00.
- **Auth:** an HttpOnly session cookie (`eo.sid`) set by `/auth/login` or `/auth/register`.
- **CSRF:** authenticated `POST/PATCH/PUT/DELETE` requests must send `X-CSRF-Token` with the
  token returned by login, register or `GET /auth/session`. Requests carrying a foreign `Origin`
  are rejected (`403 CSRF_ORIGIN`).
- **Validation:** request bodies and queries are validated with Zod; unknown fields are dropped.
  Invalid input returns `422 VALIDATION_ERROR` with field-level `details`.
- **Status codes:** 200, 201, 204, 400 (malformed JSON), 401 (not signed in), 403 (wrong role or
  CSRF), 404, 409 (conflicts such as duplicate email or slug), 413, 422, 429 (rate limited),
  503 (database unavailable).

## Endpoints

### System

| Method | Path      | Access | Notes                                                                          |
| ------ | --------- | ------ | ------------------------------------------------------------------------------ |
| GET    | `/health` | public | `200` with `database: "up"`, or `503` with `database: "down"`                  |
| GET    | `/config` | public | currency, tax rate (bps), delivery fee, free-delivery threshold, minimum order |

### Authentication

| Method | Path             | Access               | Notes                                                                                   |
| ------ | ---------------- | -------------------- | --------------------------------------------------------------------------------------- |
| POST   | `/auth/register` | public, rate limited | `{ fullName, email, password, phone? }` → `201 { user, csrfToken }` (always a CUSTOMER) |
| POST   | `/auth/login`    | public, rate limited | `{ email, password }` → `{ user, csrfToken }`; regenerates the session id               |
| POST   | `/auth/logout`   | signed in            | destroys the session, clears the cookie → `204`                                         |
| GET    | `/auth/session`  | public               | `{ user, csrfToken }` or `{ user: null, csrfToken: null }`                              |

### Current user

| Method | Path                      | Access    | Notes                                                                                   |
| ------ | ------------------------- | --------- | --------------------------------------------------------------------------------------- |
| GET    | `/users/me`               | signed in | profile                                                                                 |
| PATCH  | `/users/me`               | signed in | `{ fullName, phone }`                                                                   |
| POST   | `/users/me/password`      | signed in | `{ currentPassword, newPassword }`; signs out other sessions; returns a new `csrfToken` |
| GET    | `/users/me/addresses`     | signed in | saved addresses (default first)                                                         |
| POST   | `/users/me/addresses`     | signed in | max 10; `isDefault` moves the default                                                   |
| PATCH  | `/users/me/addresses/:id` | signed in | own addresses only (others → 404)                                                       |
| DELETE | `/users/me/addresses/:id` | signed in | soft delete; promotes a new default                                                     |

### Menu (public)

| Method | Path          | Notes                                                                                                                                                                                              |
| ------ | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/categories` | active categories with dish counts                                                                                                                                                                 |
| GET    | `/menu`       | `search`, `category` (slug), `diet` (`vegetarian,vegan,gluten-free`), `sort` (`popular`, `price-asc`, `price-desc`, `name`), `availableOnly`, `featured`, `chefSpecial`, `page`, `pageSize` (≤ 60) |
| GET    | `/menu/:slug` | dish detail with option groups, allergens, calories and prep time                                                                                                                                  |

### Back office (`/admin`, STAFF or ADMIN)

| Method | Path                                 | Access | Notes                                                                 |
| ------ | ------------------------------------ | ------ | --------------------------------------------------------------------- |
| GET    | `/admin/categories`                  | staff  | all categories, including hidden ones                                 |
| POST   | `/admin/categories`                  | admin  | `{ name, slug?, description?, sortOrder, isActive }`                  |
| PATCH  | `/admin/categories/:id`              | admin  |                                                                       |
| DELETE | `/admin/categories/:id`              | admin  | only when empty, otherwise `409 CATEGORY_NOT_EMPTY`                   |
| GET    | `/admin/menu-items`                  | staff  | `search`, `categoryId`, `availability`, `includeArchived`, pagination |
| GET    | `/admin/menu-items/:id`              | staff  | full detail including archived state                                  |
| POST   | `/admin/menu-items`                  | admin  | dish and option groups, created in one transaction                    |
| PATCH  | `/admin/menu-items/:id`              | admin  | full update; option groups are synced and keep their ids              |
| PATCH  | `/admin/menu-items/:id/availability` | staff  | `{ isAvailable }`, i.e. "86" a dish                                   |
| DELETE | `/admin/menu-items/:id`              | admin  | archive (hidden from the menu, kept for order history)                |
| POST   | `/admin/menu-items/:id/restore`      | admin  | un-archive                                                            |

#### Orders, analytics and team

| Method | Path                                | Access | Notes                                                                                                                                                  |
| ------ | ----------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/admin/orders`                     | staff  | `status` (one status, a comma list, or `ACTIVE`), `search` (order number, customer name or phone), `from`/`to` (restaurant dates), `sort`, pagination  |
| GET    | `/admin/orders/board`               | staff  | every active order, oldest first, with items, options and notes, for the kitchen board                                                                 |
| GET    | `/admin/orders/:orderNumber`        | staff  | full detail including customer contact, history with actors and `allowedTransitions` for the caller                                                    |
| PATCH  | `/admin/orders/:orderNumber/status` | staff  | `{ status, note? }`. Only the next step or `CANCELLED` (with a note) are accepted, per role; otherwise `409 INVALID_TRANSITION`. Runs under a row lock |
| GET    | `/admin/dashboard?range=7d`         | staff  | `today`, `7d` or `30d`: live counts, totals, orders per day, status mix, popular dishes, recent activity. Revenue fields are `null` for STAFF          |
| GET    | `/admin/users`                      | admin  | `search`, `role`, pagination; includes order counts and last sign-in                                                                                   |
| PATCH  | `/admin/users/:id`                  | admin  | `{ role?, isActive? }`. Signs the user out everywhere. Changing your own access returns `409 SELF_CHANGE`                                              |

Day boundaries for the dashboard and the date filters use the restaurant's time zone
(`RESTAURANT_UTC_OFFSET_MINUTES`, IST by default).

### Cart and orders

| Method | Path                          | Access              | Notes                                                                                                                                                                                                      |
| ------ | ----------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/cart/quote`                 | public              | `{ items: [{ menuItemId, quantity, optionIds, specialInstructions? }], promoCode? }` → current prices, totals, promo result and per-line issues. No side effects                                           |
| POST   | `/orders`                     | signed in           | items + `contact` + `delivery` (`{ mode: "saved", addressId }` or `{ mode: "new", address, saveAddress }`) + `paymentMethod` + `idempotencyKey` (UUID). `201`, or `200` with the existing order on a retry |
| GET    | `/orders`                     | signed in           | the caller's orders, newest first, paginated                                                                                                                                                               |
| GET    | `/orders/:orderNumber`        | owner, staff, admin | full detail with items, totals, delivery, status history and `allowedTransitions` for the caller. Other customers get `404`                                                                                |
| POST   | `/orders/:orderNumber/cancel` | owner, staff, admin | `{ reason }`. Customers can only cancel while `PLACED`; otherwise `409 INVALID_TRANSITION`                                                                                                                 |

Order placement errors: `409 CART_CHANGED` (a dish or option became unavailable or invalid,
with `details[].path = "items.<index>"`), `422 MIN_ORDER_NOT_MET`, and `422` for an invalid promo
code or someone else's address. Client-supplied prices are ignored: totals are always
recalculated from the database inside the order transaction.

### Notifications

| Method | Path                      | Access    | Notes                                 |
| ------ | ------------------------- | --------- | ------------------------------------- |
| GET    | `/notifications?limit=10` | signed in | `{ items, unreadCount }`              |
| POST   | `/notifications/read-all` | signed in | marks everything read                 |
| PATCH  | `/notifications/:id/read` | signed in | own notifications only (`404` others) |

## Realtime (Socket.IO)

The API serves Socket.IO on `/socket.io` (proxied by the web server, so the browser stays on
one origin). Realtime is an optimisation: every screen also polls, so nothing breaks when the
connection is down.

- **Authentication.** The handshake carries the same HttpOnly session cookie as REST calls.
  Only signed-in, active users can connect; anonymous handshakes fail with `UNAUTHORIZED`.
- **Origin check.** WebSocket handshakes from origins outside `WEB_ORIGIN` are refused
  (CORS does not cover WebSockets, so this blocks cross-site WebSocket hijacking).
- **Rooms.** Each socket joins `user:{id}`; STAFF and ADMIN also join `staff`. A customer can
  only ever receive events about their own orders.
- **Revocation.** Signing out, changing a password or an administrator changing someone's
  access closes the affected sockets immediately; a sweep every five minutes closes sockets
  whose session expired.
- **Payloads.** Events say _what_ changed, never personal data. Clients refetch over REST.
  Clients never emit events, and the server accepts at most 4 KB per message.

| Event                  | Room(s)                 | Payload                                              |
| ---------------------- | ----------------------- | ---------------------------------------------------- |
| `order:created`        | `staff`                 | `{ orderNumber, status, previousStatus, updatedAt }` |
| `order:updated`        | `user:{owner}`, `staff` | `{ orderNumber, status, previousStatus, updatedAt }` |
| `notification:created` | `user:{id}`             | none                                                 |

Events are published only after the database transaction commits (see
`apps/api/src/realtime/events.ts`), so a client that refetches always sees the new state.
A single API process is assumed; running several would need the Socket.IO Redis adapter.

## Security summary

- Sessions are stored in MySQL; the cookie is `HttpOnly`, `SameSite=Lax` and `Secure` in production.
- Passwords are hashed with argon2id (OWASP parameters); login responses don't reveal whether an
  email exists, and unknown emails still spend hashing time.
- RBAC is enforced on the server for every route; hiding a button in the UI is never relied on.
- Login/register are rate limited per IP (default 20 per 15 minutes); all API routes have a global
  per-IP limit.
- Helmet sets strict security headers; CORS only allows the configured web origins.
- All SQL uses `?` placeholders; ORDER BY clauses come from server-side allowlists.
- Logs are structured (Pino) and redact cookies, CSRF tokens and password fields.

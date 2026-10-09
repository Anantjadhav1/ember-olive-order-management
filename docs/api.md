# API reference

Base URL: `/api/v1` (the web app proxies it, so browsers call the same origin).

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
| GET    | `/menu`       | `search`, `category` (slug), `diet` (`vegetarian,vegan,gluten-free`), `sort` (`popular`, `price-asc`, `price-desc`, `name`), `availableOnly`, `featured`, `chefSpecial`, `page`, `pageSize` (≤ 48) |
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

Cart, orders, notifications, the kitchen queue and analytics are added in phases 3 and 4.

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

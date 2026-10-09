# Database design

MySQL 9.7 LTS (8.4 LTS compatible), InnoDB, `utf8mb4_0900_ai_ci`, every timestamp in UTC with
millisecond precision. The schema is created by versioned migrations in
[`database/migrations`](../database/migrations) and tracked in a `schema_migrations` table
(filename + SHA-256 checksum).

## Entity relationships

```mermaid
erDiagram
  users ||--o{ sessions : "signs in with"
  users ||--o{ addresses : saves
  users ||--o{ orders : places
  users ||--o{ notifications : receives
  users ||--o{ order_status_events : "changes (staff)"
  categories ||--o{ menu_items : groups
  menu_items ||--o{ menu_item_option_groups : offers
  menu_item_option_groups ||--o{ menu_item_options : contains
  promo_codes |o--o{ orders : discounts
  orders ||--|{ order_items : contains
  menu_items |o--o{ order_items : "snapshot of"
  order_items ||--o{ order_item_options : "chosen with"
  menu_item_options |o--o{ order_item_options : "snapshot of"
  orders ||--|{ order_status_events : "history of"
  orders |o--o{ notifications : "about"
```

## Tables

| Table                     | Purpose                                           | Notable constraints                                                                                                                                                                       |
| ------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                   | Accounts with role `CUSTOMER`, `STAFF` or `ADMIN` | unique email; argon2id `password_hash`; `is_active` for deactivation                                                                                                                      |
| `sessions`                | express-session rows (server-side sessions)       | `user_id` FK (cascade) so all sessions of a user can be revoked; indexed `expires_at`                                                                                                     |
| `addresses`               | Saved delivery addresses                          | soft delete (`deleted_at`); one default per user (enforced in the service)                                                                                                                |
| `categories`              | Menu sections                                     | unique `slug` and `name`; `is_active`; `sort_order`                                                                                                                                       |
| `menu_items`              | Dishes                                            | `price DECIMAL(10,2)` with `CHECK (price > 0)`; spice 0–3; vegan ⇒ vegetarian (`CHECK`); archived via `archived_at`; FK to category `ON DELETE RESTRICT`                                  |
| `menu_item_option_groups` | e.g. "Size", "Extras"                             | `SINGLE`/`MULTIPLE`, min/max selections (`CHECK`); unique name per dish                                                                                                                   |
| `menu_item_options`       | e.g. "12\" Classic +₹120"                         | `price_delta DECIMAL(10,2) >= 0`; unique name per group                                                                                                                                   |
| `promo_codes`             | Discount codes                                    | `PERCENT` (≤ 100) or `FLAT`; minimum subtotal; cap; validity window; usage limit                                                                                                          |
| `orders`                  | One row per order                                 | human-readable unique `order_number`; snapshot of customer and address; all money as DECIMAL; `CHECK (total = subtotal − discount + tax + delivery)`; unique `(user_id, idempotency_key)` |
| `order_items`             | Lines of an order                                 | **snapshot** of dish name, slug, image and prices; `CHECK (line_total = unit_price × quantity)`; FK to dish `ON DELETE SET NULL`                                                          |
| `order_item_options`      | Chosen options per line                           | snapshot of group/option names and price deltas                                                                                                                                           |
| `order_status_events`     | Append-only status history                        | `from_status` → `to_status`, who changed it, optional note, timestamp                                                                                                                     |
| `notifications`           | In-app messages                                   | `read_at` for unread state                                                                                                                                                                |

## Design decisions

**Money.** Prices and totals are `DECIMAL(10,2)`, which is exact. The API reads them as strings
(`"349.00"`), converts them to integer minor units (paise) with string arithmetic, does every
calculation on integers, and converts back for storage. Tax and percentage discounts use basis
points and round half up. No floating-point maths is involved.

**Order status.** The current status lives on `orders.status` (an `ENUM`, indexed together with
`placed_at` for dashboards and queues). Every change is also appended to `order_status_events`,
so the full timeline is auditable and can be shown to customers. Allowed transitions are defined
once in `packages/shared/src/order-status.ts` and enforced by the API.

**Historical accuracy.** Orders copy everything a receipt needs (customer, address, dish names,
unit prices, chosen options) when they are placed. Editing or archiving a dish, or a customer
changing their profile, never changes past orders.

**Deletion rules.**

- Dishes are archived, not deleted (`archived_at`), so order lines keep their link.
- Categories can only be deleted while empty (`ON DELETE RESTRICT`, plus a friendly 409).
- Addresses are soft-deleted; orders hold their own copy.
- Deleting an order (not exposed by the API) cascades to its items, options, events and notifications.
- Users with orders cannot be deleted (`ON DELETE RESTRICT`); they are deactivated instead.

**Integrity in transactions.** Placing an order (order, items, options, status event, promo usage,
saved address) and editing a dish with its option groups each run in a single transaction
(`withTransaction` in `apps/api/src/db/pool.ts`): either everything is written or nothing is.

**Indexes** follow the real queries: `orders(status, placed_at)` for queues and dashboards,
`orders(user_id, placed_at)` for order history, `order_status_events(order_id, created_at)` for
timelines, `menu_items(category_id, archived_at, is_available)` for the menu, and
`sessions(expires_at)` for cleanup.

**Search.** Menu search uses `LIKE` with escaped wildcards over name and descriptions, which is
plenty for a restaurant-sized catalogue. A large catalogue would move to a `FULLTEXT` index.

## Local workflow

| Command              | Effect                                                           |
| -------------------- | ---------------------------------------------------------------- |
| `npm run db:migrate` | Apply pending migrations (refuses if an applied file was edited) |
| `npm run db:status`  | List migrations and when they were applied                       |
| `npm run db:seed`    | Replace all data with the demo dataset (disabled in production)  |
| `npm run db:reset`   | Drop all tables, migrate, seed (disabled in production)          |

**Backup and restore (local).** With the MySQL client tools from the same installation:

```bash
mysqldump -h 127.0.0.1 -P 3307 -u ember -p --single-transaction --routines ember_olive > backups/ember_olive.sql
mysql -h 127.0.0.1 -P 3307 -u ember -p ember_olive < backups/ember_olive.sql
```

`backups/` and `*.dump` files are gitignored. Never commit database dumps.

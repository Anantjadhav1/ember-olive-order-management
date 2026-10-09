-- 0003: orders. Every order snapshots the customer, address, dish names and prices, so a
-- receipt stays accurate even if the menu or the customer's profile changes later.
--
-- Status strategy: the current status lives on orders.status (fast filtering, indexed);
-- every change is also appended to order_status_events (complete, auditable history).

CREATE TABLE orders (
  id                     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_number           VARCHAR(20)     NOT NULL,
  user_id                BIGINT UNSIGNED NOT NULL,
  status                 ENUM('PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED')
                         NOT NULL DEFAULT 'PLACED',
  payment_method         ENUM('CASH_ON_DELIVERY', 'CARD_ON_DELIVERY') NOT NULL,
  payment_status         ENUM('UNPAID', 'PAID', 'VOID') NOT NULL DEFAULT 'UNPAID',
  customer_name          VARCHAR(120)    NOT NULL,
  customer_email         VARCHAR(255)    NOT NULL,
  customer_phone         VARCHAR(20)     NOT NULL,
  delivery_recipient     VARCHAR(120)    NOT NULL,
  delivery_phone         VARCHAR(20)     NOT NULL,
  delivery_line1         VARCHAR(160)    NOT NULL,
  delivery_line2         VARCHAR(160)    NULL,
  delivery_city          VARCHAR(80)     NOT NULL,
  delivery_state         VARCHAR(80)     NOT NULL,
  delivery_postal_code   VARCHAR(12)     NOT NULL,
  delivery_instructions  VARCHAR(500)    NULL,
  subtotal               DECIMAL(10, 2)  NOT NULL,
  discount_total         DECIMAL(10, 2)  NOT NULL DEFAULT 0.00,
  tax_total              DECIMAL(10, 2)  NOT NULL,
  delivery_fee           DECIMAL(10, 2)  NOT NULL,
  total                  DECIMAL(10, 2)  NOT NULL,
  tax_rate_bps           SMALLINT UNSIGNED NOT NULL,
  promo_code_id          INT UNSIGNED    NULL,
  promo_code             VARCHAR(32)     NULL,
  idempotency_key        CHAR(36)        NOT NULL,
  cancel_reason          VARCHAR(255)    NULL,
  estimated_delivery_at  DATETIME(3)     NULL,
  placed_at              DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at             DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at             DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_orders_number (order_number),
  UNIQUE KEY uq_orders_idempotency (user_id, idempotency_key),
  KEY idx_orders_user_placed (user_id, placed_at),
  KEY idx_orders_status_placed (status, placed_at),
  KEY idx_orders_placed (placed_at),
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_orders_promo FOREIGN KEY (promo_code_id) REFERENCES promo_codes (id) ON DELETE SET NULL,
  CONSTRAINT chk_orders_amounts CHECK (
    subtotal >= 0 AND discount_total >= 0 AND tax_total >= 0 AND delivery_fee >= 0
    AND total = subtotal - discount_total + tax_total + delivery_fee
  )
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE order_items (
  id                    BIGINT UNSIGNED   NOT NULL AUTO_INCREMENT,
  order_id              BIGINT UNSIGNED   NOT NULL,
  menu_item_id          INT UNSIGNED      NULL,
  item_name             VARCHAR(120)      NOT NULL,
  item_slug             VARCHAR(140)      NULL,
  image_url             VARCHAR(500)      NULL,
  base_price            DECIMAL(10, 2)    NOT NULL,
  unit_price            DECIMAL(10, 2)    NOT NULL,
  quantity              SMALLINT UNSIGNED NOT NULL,
  line_total            DECIMAL(10, 2)    NOT NULL,
  special_instructions  VARCHAR(200)      NULL,
  PRIMARY KEY (id),
  KEY idx_order_items_order (order_id),
  KEY idx_order_items_menu_item (menu_item_id),
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_menu_item FOREIGN KEY (menu_item_id) REFERENCES menu_items (id) ON DELETE SET NULL,
  CONSTRAINT chk_order_items_quantity CHECK (quantity BETWEEN 1 AND 50),
  CONSTRAINT chk_order_items_total CHECK (line_total = unit_price * quantity)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE order_item_options (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_item_id  BIGINT UNSIGNED NOT NULL,
  option_id      INT UNSIGNED    NULL,
  group_name     VARCHAR(80)     NOT NULL,
  option_name    VARCHAR(80)     NOT NULL,
  price_delta    DECIMAL(10, 2)  NOT NULL,
  PRIMARY KEY (id),
  KEY idx_order_item_options_item (order_item_id),
  CONSTRAINT fk_order_item_options_item FOREIGN KEY (order_item_id) REFERENCES order_items (id) ON DELETE CASCADE,
  CONSTRAINT fk_order_item_options_option FOREIGN KEY (option_id) REFERENCES menu_item_options (id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE order_status_events (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id            BIGINT UNSIGNED NOT NULL,
  from_status         ENUM('PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED') NULL,
  to_status           ENUM('PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED') NOT NULL,
  changed_by_user_id  BIGINT UNSIGNED NULL,
  note                VARCHAR(255)    NULL,
  created_at          DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_status_events_order (order_id, created_at),
  KEY idx_status_events_created (created_at),
  CONSTRAINT fk_status_events_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_status_events_user FOREIGN KEY (changed_by_user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

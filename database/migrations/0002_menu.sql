-- 0002: the catalogue. Prices are DECIMAL(10,2): exact decimal storage, never floats.

CREATE TABLE categories (
  id           INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  name         VARCHAR(80)   NOT NULL,
  slug         VARCHAR(100)  NOT NULL,
  description  VARCHAR(500)  NULL,
  sort_order   INT           NOT NULL DEFAULT 0,
  is_active    TINYINT(1)    NOT NULL DEFAULT 1,
  created_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_slug (slug),
  UNIQUE KEY uq_categories_name (name),
  KEY idx_categories_active_sort (is_active, sort_order)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- Dishes are archived (archived_at) rather than deleted, so historical orders keep a link.
CREATE TABLE menu_items (
  id                 INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  category_id        INT UNSIGNED      NOT NULL,
  name               VARCHAR(120)      NOT NULL,
  slug               VARCHAR(140)      NOT NULL,
  short_description  VARCHAR(255)      NOT NULL,
  description        TEXT              NOT NULL,
  price              DECIMAL(10, 2)    NOT NULL,
  image_url          VARCHAR(500)      NULL,
  image_alt          VARCHAR(255)      NULL,
  is_vegetarian      TINYINT(1)        NOT NULL DEFAULT 0,
  is_vegan           TINYINT(1)        NOT NULL DEFAULT 0,
  is_gluten_free     TINYINT(1)        NOT NULL DEFAULT 0,
  spice_level        TINYINT UNSIGNED  NOT NULL DEFAULT 0,
  allergens          JSON              NULL,
  calories           SMALLINT UNSIGNED NULL,
  prep_time_minutes  SMALLINT UNSIGNED NOT NULL DEFAULT 15,
  is_available       TINYINT(1)        NOT NULL DEFAULT 1,
  is_featured        TINYINT(1)        NOT NULL DEFAULT 0,
  is_chef_special    TINYINT(1)        NOT NULL DEFAULT 0,
  created_at         DATETIME(3)       NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at         DATETIME(3)       NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  archived_at        DATETIME(3)       NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_menu_items_slug (slug),
  KEY idx_menu_items_category (category_id, archived_at, is_available),
  KEY idx_menu_items_flags (archived_at, is_featured, is_chef_special),
  KEY idx_menu_items_price (price),
  CONSTRAINT fk_menu_items_category FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE RESTRICT,
  CONSTRAINT chk_menu_items_price CHECK (price > 0),
  CONSTRAINT chk_menu_items_spice CHECK (spice_level <= 3),
  CONSTRAINT chk_menu_items_vegan CHECK (is_vegan = 0 OR is_vegetarian = 1)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- Customisation: e.g. "Size" (SINGLE, required) or "Extras" (MULTIPLE, up to 3).
CREATE TABLE menu_item_option_groups (
  id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  menu_item_id    INT UNSIGNED     NOT NULL,
  name            VARCHAR(80)      NOT NULL,
  selection_type  ENUM('SINGLE', 'MULTIPLE') NOT NULL,
  is_required     TINYINT(1)       NOT NULL DEFAULT 0,
  min_select      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  max_select      TINYINT UNSIGNED NOT NULL DEFAULT 1,
  sort_order      INT              NOT NULL DEFAULT 0,
  created_at      DATETIME(3)      NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at      DATETIME(3)      NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_option_groups_item_name (menu_item_id, name),
  CONSTRAINT fk_option_groups_item FOREIGN KEY (menu_item_id) REFERENCES menu_items (id) ON DELETE CASCADE,
  CONSTRAINT chk_option_groups_range CHECK (min_select <= max_select AND max_select >= 1)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE menu_item_options (
  id            INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  group_id      INT UNSIGNED   NOT NULL,
  name          VARCHAR(80)    NOT NULL,
  price_delta   DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  is_default    TINYINT(1)     NOT NULL DEFAULT 0,
  is_available  TINYINT(1)     NOT NULL DEFAULT 1,
  sort_order    INT            NOT NULL DEFAULT 0,
  created_at    DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_options_group_name (group_id, name),
  CONSTRAINT fk_options_group FOREIGN KEY (group_id) REFERENCES menu_item_option_groups (id) ON DELETE CASCADE,
  CONSTRAINT chk_options_price CHECK (price_delta >= 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE promo_codes (
  id               INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  code             VARCHAR(32)    NOT NULL,
  description      VARCHAR(255)   NULL,
  -- PERCENT: discount_value is a percentage (10.00 = 10%). FLAT: an amount in currency.
  discount_type    ENUM('PERCENT', 'FLAT') NOT NULL,
  discount_value   DECIMAL(10, 2) NOT NULL,
  min_subtotal     DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  max_discount     DECIMAL(10, 2) NULL,
  starts_at        DATETIME(3)    NULL,
  ends_at          DATETIME(3)    NULL,
  usage_limit      INT UNSIGNED   NULL,
  times_used       INT UNSIGNED   NOT NULL DEFAULT 0,
  is_active        TINYINT(1)     NOT NULL DEFAULT 1,
  created_at       DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at       DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_promo_codes_code (code),
  CONSTRAINT chk_promo_value CHECK (discount_value > 0 AND (discount_type = 'FLAT' OR discount_value <= 100))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

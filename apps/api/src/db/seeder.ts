import fs from 'node:fs/promises';
import path from 'node:path';
import {
  calculateOrderTotals,
  ORDER_FLOW,
  ORDER_STATUS_META,
  toMinor,
  type OrderStatus,
  type PaymentMethod,
  type PromoRule,
} from '@ember-olive/shared';
import type { Connection, PoolConnection, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { config } from '../config/env.js';
import { hashPassword } from '../modules/auth/password.js';
import { generateOrderNumber } from '../modules/orders/order-number.js';
import {
  insertNotification,
  insertOrderGraph,
  insertStatusEvent,
  type NewOrderItem,
} from '../modules/orders/orders.write.js';
import { DATABASE_DIR } from './migrator.js';
import { run } from './pool.js';

const SEEDS_DIR = path.join(DATABASE_DIR, 'seeds');
const decimal = z.string().regex(/^\d+(\.\d{1,2})?$/);

const optionSchema = z.object({
  name: z.string(),
  priceDelta: decimal.default('0.00'),
  isDefault: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
});
const groupSchema = z.object({
  name: z.string(),
  selectionType: z.enum(['SINGLE', 'MULTIPLE']),
  isRequired: z.boolean(),
  minSelect: z.number().int(),
  maxSelect: z.number().int(),
  options: z.array(optionSchema).min(1),
});
const menuSchema = z.object({
  optionTemplates: z.record(z.string(), z.array(groupSchema)),
  items: z.array(
    z.object({
      category: z.string(),
      slug: z.string(),
      name: z.string(),
      shortDescription: z.string(),
      description: z.string(),
      /** Overrides the default "name: short description" alt text. */
      imageAlt: z.string().optional(),
      price: decimal,
      isVegetarian: z.boolean().default(false),
      isVegan: z.boolean().default(false),
      isGlutenFree: z.boolean().default(false),
      spiceLevel: z.number().int().min(0).max(3).default(0),
      isFeatured: z.boolean().default(false),
      isChefSpecial: z.boolean().default(false),
      isAvailable: z.boolean().default(true),
      allergens: z.array(z.string()).default([]),
      calories: z.number().int().nullable().default(null),
      prepTimeMinutes: z.number().int().default(15),
      optionTemplate: z.string().optional(),
      optionGroups: z.array(groupSchema).optional(),
    }),
  ),
});
const categoriesSchema = z.array(
  z.object({
    name: z.string(),
    slug: z.string(),
    description: z.string(),
    sortOrder: z.number().int(),
  }),
);
const addressSchema = z.object({
  label: z.string(),
  recipientName: z.string(),
  phone: z.string(),
  line1: z.string(),
  line2: z.string().optional(),
  city: z.string(),
  state: z.string(),
  postalCode: z.string(),
  isDefault: z.boolean(),
});
const usersSchema = z.object({
  users: z.array(
    z.object({
      email: z.string(),
      password: z.string(),
      fullName: z.string(),
      phone: z.string(),
      role: z.enum(['CUSTOMER', 'STAFF', 'ADMIN']),
      addresses: z.array(addressSchema).default([]),
    }),
  ),
});
const promosSchema = z.array(
  z.object({
    code: z.string(),
    description: z.string(),
    discountType: z.enum(['PERCENT', 'FLAT']),
    discountValue: decimal,
    minSubtotal: decimal,
    maxDiscount: decimal.nullable(),
    endsDaysAgo: z.number().int().optional(),
  }),
);

async function readSeed<S extends z.ZodType>(file: string, schema: S): Promise<z.output<S>> {
  const raw = JSON.parse(await fs.readFile(path.join(SEEDS_DIR, file), 'utf8'));
  return schema.parse(raw);
}

/** Small deterministic PRNG so the generated order history is identical on every run. */
function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DATA_TABLES = [
  'notifications',
  'order_status_events',
  'order_item_options',
  'order_items',
  'orders',
  'promo_codes',
  'menu_item_options',
  'menu_item_option_groups',
  'menu_items',
  'categories',
  'addresses',
  'sessions',
  'users',
];

/** Empties every application table (keeps schema_migrations). Never used in production. */
export async function truncateAll(connection: Connection | PoolConnection) {
  if (config.isProduction) throw new Error('Refusing to truncate tables in production.');
  await connection.query('SET FOREIGN_KEY_CHECKS = 0');
  try {
    for (const table of DATA_TABLES) await connection.query(`TRUNCATE TABLE \`${table}\``);
  } finally {
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');
  }
}

interface SeedOptions {
  /** Generate ~30 days of demo order history (on by default). */
  orders?: boolean;
  /** Fixed "now", useful for tests. */
  now?: Date;
  log?: (message: string) => void;
}

export interface SeedSummary {
  users: number;
  categories: number;
  menuItems: number;
  promoCodes: number;
  orders: number;
}

export async function seedDatabase(
  connection: PoolConnection,
  { orders = true, now = new Date(), log = () => {} }: SeedOptions = {},
): Promise<SeedSummary> {
  const [categories, menu, userSeed, promos] = await Promise.all([
    readSeed('categories.json', categoriesSchema),
    readSeed('menu.json', menuSchema),
    readSeed('users.json', usersSchema),
    readSeed('promo-codes.json', promosSchema),
  ]);

  await truncateAll(connection);
  await connection.beginTransaction();
  try {
    // Users and addresses
    log('Seeding users');
    const userIds = new Map<string, number>();
    const hashes = await Promise.all(userSeed.users.map((user) => hashPassword(user.password)));
    for (const [index, user] of userSeed.users.entries()) {
      const result = await run(
        connection,
        'INSERT INTO users (email, password_hash, full_name, phone, role) VALUES (?, ?, ?, ?, ?)',
        [user.email, hashes[index]!, user.fullName, user.phone, user.role],
      );
      userIds.set(user.email, result.insertId);
      for (const address of user.addresses) {
        await run(
          connection,
          `INSERT INTO addresses (user_id, label, recipient_name, phone, line1, line2, city, state, postal_code, is_default)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            userIds.get(user.email)!,
            address.label,
            address.recipientName,
            address.phone,
            address.line1,
            address.line2 ?? null,
            address.city,
            address.state,
            address.postalCode,
            address.isDefault ? 1 : 0,
          ],
        );
      }
    }

    // Categories
    log('Seeding categories and menu');
    const categoryIds = new Map<string, number>();
    for (const category of categories) {
      const result = await run(
        connection,
        'INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)',
        [category.name, category.slug, category.description, category.sortOrder],
      );
      categoryIds.set(category.slug, result.insertId);
    }

    // Menu items with option groups
    for (const item of menu.items) {
      const categoryId = categoryIds.get(item.category);
      if (!categoryId) throw new Error(`Unknown category ${item.category} for ${item.slug}`);
      const result = await run(
        connection,
        `INSERT INTO menu_items (
           category_id, name, slug, short_description, description, price, image_url, image_alt,
           is_vegetarian, is_vegan, is_gluten_free, spice_level, allergens, calories,
           prep_time_minutes, is_available, is_featured, is_chef_special
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          categoryId,
          item.name,
          item.slug,
          item.shortDescription,
          item.description,
          item.price,
          `/media/dishes/${item.slug}-1100.webp`,
          item.imageAlt ?? `${item.name}: ${item.shortDescription.replace(/\.$/, '')}`,
          item.isVegetarian ? 1 : 0,
          item.isVegan ? 1 : 0,
          item.isGlutenFree ? 1 : 0,
          item.spiceLevel,
          JSON.stringify(item.allergens),
          item.calories,
          item.prepTimeMinutes,
          item.isAvailable ? 1 : 0,
          item.isFeatured ? 1 : 0,
          item.isChefSpecial ? 1 : 0,
        ],
      );
      const menuItemId = result.insertId;
      const groups =
        item.optionGroups ??
        (item.optionTemplate ? menu.optionTemplates[item.optionTemplate] : []) ??
        [];
      for (const [groupIndex, group] of groups.entries()) {
        const groupResult = await run(
          connection,
          `INSERT INTO menu_item_option_groups (menu_item_id, name, selection_type, is_required, min_select, max_select, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            menuItemId,
            group.name,
            group.selectionType,
            group.isRequired ? 1 : 0,
            group.minSelect,
            group.maxSelect,
            groupIndex,
          ],
        );
        const groupId = groupResult.insertId;
        for (const [optionIndex, option] of group.options.entries()) {
          await connection.query(
            `INSERT INTO menu_item_options (group_id, name, price_delta, is_default, is_available, sort_order)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              groupId,
              option.name,
              option.priceDelta,
              option.isDefault ? 1 : 0,
              option.isAvailable ? 1 : 0,
              optionIndex,
            ],
          );
        }
      }
    }

    // Promo codes
    for (const promo of promos) {
      const endsAt = promo.endsDaysAgo
        ? new Date(now.getTime() - promo.endsDaysAgo * 86_400_000)
        : null;
      await connection.query(
        `INSERT INTO promo_codes (code, description, discount_type, discount_value, min_subtotal, max_discount, ends_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          promo.code,
          promo.description,
          promo.discountType,
          promo.discountValue,
          promo.minSubtotal,
          promo.maxDiscount,
          endsAt,
        ],
      );
    }

    let orderCount = 0;
    if (orders) {
      log('Generating demo order history');
      orderCount = await seedOrders(connection, now, userIds);
    }
    await connection.commit();
    return {
      users: userSeed.users.length,
      categories: categories.length,
      menuItems: menu.items.length,
      promoCodes: promos.length,
      orders: orderCount,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  }
}

/* ------------------------------------------------------------------ order history */

interface SeedMenuOption {
  id: number;
  groupId: number;
  name: string;
  priceDeltaMinor: number;
}
interface SeedMenuGroup {
  id: number;
  name: string;
  selectionType: 'SINGLE' | 'MULTIPLE';
  isRequired: boolean;
  maxSelect: number;
  options: SeedMenuOption[];
}
interface SeedMenuItem {
  id: number;
  slug: string;
  name: string;
  imageUrl: string | null;
  priceMinor: number;
  weight: number;
  groups: SeedMenuGroup[];
}

const FALLBACK_ADDRESSES = [
  { line1: '7 Lane C, Aundh Road', city: 'Pune', state: 'Maharashtra', postalCode: '411007' },
  {
    line1: '301 Riverview Apartments, Viman Nagar',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411014',
  },
  {
    line1: '55 Model Colony, Shivajinagar',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411016',
  },
  {
    line1: '12 Ganesh Peth, Near Laxmi Road',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411002',
  },
];

const CANCEL_REASONS = [
  'Customer requested cancellation by phone',
  'Duplicate order placed by mistake',
  'Delivery address outside our current zone',
];

/** A date in IST (UTC+5:30) on `daysAgo` days before `now`, at the given local hour/minute. */
function istDate(now: Date, daysAgo: number, hour: number, minute: number) {
  const istNow = new Date(now.getTime() + 330 * 60_000);
  const date = Date.UTC(
    istNow.getUTCFullYear(),
    istNow.getUTCMonth(),
    istNow.getUTCDate() - daysAgo,
    hour,
    minute,
  );
  return new Date(date - 330 * 60_000);
}

async function loadSeedMenu(connection: PoolConnection): Promise<SeedMenuItem[]> {
  const [items] = await connection.query<RowDataPacket[]>(
    'SELECT id, slug, name, image_url, price, is_featured, is_chef_special FROM menu_items WHERE is_available = 1',
  );
  const [groups] = await connection.query<RowDataPacket[]>(
    'SELECT id, menu_item_id, name, selection_type, is_required, max_select FROM menu_item_option_groups ORDER BY sort_order',
  );
  const [options] = await connection.query<RowDataPacket[]>(
    'SELECT id, group_id, name, price_delta FROM menu_item_options WHERE is_available = 1 ORDER BY sort_order',
  );
  return items.map((item) => ({
    id: Number(item.id),
    slug: String(item.slug),
    name: String(item.name),
    imageUrl: item.image_url ? String(item.image_url) : null,
    priceMinor: toMinor(String(item.price)),
    // Featured and chef dishes sell more, which makes the analytics look realistic.
    weight: item.is_featured ? 5 : item.is_chef_special ? 3 : 1,
    groups: groups
      .filter((group) => Number(group.menu_item_id) === Number(item.id))
      .map((group) => ({
        id: Number(group.id),
        name: String(group.name),
        selectionType: group.selection_type as 'SINGLE' | 'MULTIPLE',
        isRequired: Boolean(group.is_required),
        maxSelect: Number(group.max_select),
        options: options
          .filter((option) => Number(option.group_id) === Number(group.id))
          .map((option) => ({
            id: Number(option.id),
            groupId: Number(group.id),
            name: String(option.name),
            priceDeltaMinor: toMinor(String(option.price_delta)),
          })),
      })),
  }));
}

async function seedOrders(connection: PoolConnection, now: Date, userIds: Map<string, number>) {
  const random = mulberry32(20_261_009);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
  const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const randomBytes = (size: number) =>
    Uint8Array.from({ length: size }, () => Math.floor(random() * 256));

  const menu = await loadSeedMenu(connection);
  const weighted = menu.flatMap((item) => Array.from({ length: item.weight }, () => item));
  const [customers] = await connection.query<RowDataPacket[]>(
    `SELECT u.id, u.email, u.full_name, u.phone, a.recipient_name, a.phone AS address_phone, a.line1, a.line2,
            a.city, a.state, a.postal_code
       FROM users u
       LEFT JOIN addresses a ON a.user_id = u.id AND a.is_default = 1 AND a.deleted_at IS NULL
      WHERE u.role = 'CUSTOMER'`,
  );
  const staffId = userIds.get('staff@ember-olive.test') ?? null;
  const adminId = userIds.get('admin@ember-olive.test') ?? null;
  const guestId = userIds.get('guest@ember-olive.test');
  const [promoRows] = await connection.query<RowDataPacket[]>(
    "SELECT id, code, discount_type, discount_value, min_subtotal, max_discount FROM promo_codes WHERE code = 'WELCOME10'",
  );
  const welcome = promoRows[0];
  const welcomeRule: PromoRule | null = welcome
    ? {
        code: String(welcome.code),
        discountType: welcome.discount_type,
        discountValue: toMinor(String(welcome.discount_value)),
        minSubtotalMinor: toMinor(String(welcome.min_subtotal)),
        maxDiscountMinor: welcome.max_discount ? toMinor(String(welcome.max_discount)) : null,
      }
    : null;

  // Today's live kitchen: one order per active stage, placed minutes ago.
  const todayPlan: Array<{ status: OrderStatus; minutesAgo: number; guest?: boolean }> = [
    { status: 'PLACED', minutesAgo: 3 },
    { status: 'PLACED', minutesAgo: 7 },
    { status: 'CONFIRMED', minutesAgo: 12 },
    { status: 'PREPARING', minutesAgo: 18, guest: true },
    { status: 'PREPARING', minutesAgo: 24 },
    { status: 'READY', minutesAgo: 31 },
    { status: 'OUT_FOR_DELIVERY', minutesAgo: 44, guest: true },
    { status: 'DELIVERED', minutesAgo: 95 },
    { status: 'DELIVERED', minutesAgo: 150 },
  ];

  type Plan = { placedAt: Date; status: OrderStatus; guest: boolean; live: boolean };
  const plans: Plan[] = [];
  for (let daysAgo = 29; daysAgo >= 1; daysAgo -= 1) {
    const weekday = istDate(now, daysAgo, 12, 0).getUTCDay();
    const count = between(2, 4) + (weekday === 5 || weekday === 6 ? 2 : 0);
    for (let index = 0; index < count; index += 1) {
      plans.push({
        placedAt: istDate(now, daysAgo, between(12, 22), between(0, 59)),
        status: random() < 0.09 ? 'CANCELLED' : 'DELIVERED',
        guest: daysAgo % 6 === 0 && index === 0,
        live: false,
      });
    }
  }
  for (const entry of todayPlan) {
    plans.push({
      placedAt: new Date(now.getTime() - entry.minutesAgo * 60_000),
      status: entry.status,
      guest: Boolean(entry.guest),
      live: true,
    });
  }

  let created = 0;
  for (const plan of plans) {
    const customer =
      plan.guest && guestId
        ? customers.find((row) => Number(row.id) === guestId)!
        : pick(customers.filter((row) => Number(row.id) !== guestId));
    const fallback = pick(FALLBACK_ADDRESSES);

    const items: NewOrderItem[] = [];
    const lineCount = between(1, 4);
    for (let line = 0; line < lineCount; line += 1) {
      const dish = pick(weighted);
      if (items.some((existing) => existing.menuItemId === dish.id)) continue;
      const options = dish.groups.flatMap((group) => {
        if (!group.options.length) return [];
        if (group.selectionType === 'SINGLE') {
          if (!group.isRequired && random() < 0.6) return [];
          return [pick(group.options)];
        }
        return random() < 0.35 ? [pick(group.options)] : [];
      });
      const unitPriceMinor =
        dish.priceMinor + options.reduce((sum, option) => sum + option.priceDeltaMinor, 0);
      const quantity = random() < 0.75 ? 1 : between(2, 3);
      items.push({
        menuItemId: dish.id,
        name: dish.name,
        slug: dish.slug,
        imageUrl: dish.imageUrl,
        basePriceMinor: dish.priceMinor,
        unitPriceMinor,
        quantity,
        lineTotalMinor: unitPriceMinor * quantity,
        specialInstructions:
          random() < 0.12 ? pick(['Extra crispy please', 'No onions', 'Sauce on the side']) : null,
        options: options.map((option) => ({
          optionId: option.id,
          groupName: dish.groups.find((group) => group.id === option.groupId)!.name,
          optionName: option.name,
          priceDeltaMinor: option.priceDeltaMinor,
        })),
      });
    }

    const usePromo = welcomeRule && random() < 0.12;
    const totals = calculateOrderTotals(items, config.pricing, usePromo ? welcomeRule : null);
    if (!totals.meetsMinimum) {
      // Bump the first line so every seeded order is a valid order.
      const first = items[0]!;
      first.quantity += 1;
      first.lineTotalMinor = first.unitPriceMinor * first.quantity;
    }
    const finalTotals = calculateOrderTotals(items, config.pricing, usePromo ? welcomeRule : null);
    const paymentMethod: PaymentMethod = random() < 0.6 ? 'CASH_ON_DELIVERY' : 'CARD_ON_DELIVERY';

    // Build the status timeline up to the planned status.
    const targetIndex =
      plan.status === 'CANCELLED' ? between(0, 1) : ORDER_FLOW.indexOf(plan.status);
    const timeline: Array<{ status: OrderStatus; at: Date }> = [
      { status: 'PLACED', at: plan.placedAt },
    ];
    const gaps = [0, between(2, 5), between(3, 8), between(12, 20), between(3, 6), between(15, 28)];
    let cursor = plan.placedAt.getTime();
    for (let step = 1; step <= targetIndex; step += 1) {
      cursor += gaps[step]! * 60_000;
      timeline.push({
        status: ORDER_FLOW[step]!,
        at: new Date(Math.min(cursor, now.getTime() - 30_000)),
      });
    }
    if (plan.status === 'CANCELLED') {
      cursor += between(2, 6) * 60_000;
      timeline.push({ status: 'CANCELLED', at: new Date(cursor) });
    }
    const cancelReason = plan.status === 'CANCELLED' ? pick(CANCEL_REASONS) : null;

    const orderId = await insertOrderGraph(connection, {
      orderNumber: generateOrderNumber(randomBytes),
      userId: Number(customer.id),
      status: plan.status,
      paymentMethod,
      paymentStatus:
        plan.status === 'DELIVERED' ? 'PAID' : plan.status === 'CANCELLED' ? 'VOID' : 'UNPAID',
      customer: {
        name: String(customer.full_name),
        email: String(customer.email),
        phone: String(customer.phone),
      },
      delivery: {
        recipientName: String(customer.recipient_name ?? customer.full_name),
        phone: String(customer.address_phone ?? customer.phone),
        line1: String(customer.line1 ?? fallback.line1),
        line2: customer.line2 ? String(customer.line2) : null,
        city: String(customer.city ?? fallback.city),
        state: String(customer.state ?? fallback.state),
        postalCode: String(customer.postal_code ?? fallback.postalCode),
        instructions: random() < 0.2 ? 'Please call when you arrive at the gate.' : null,
      },
      totals: finalTotals,
      taxRateBps: config.pricing.taxRateBps,
      promo: usePromo && welcome ? { id: Number(welcome.id), code: String(welcome.code) } : null,
      idempotencyKey: `00000000-0000-4000-8000-${String(created).padStart(12, '0')}`,
      estimatedDeliveryAt: new Date(
        plan.placedAt.getTime() + config.pricing.estimatedDeliveryMinutes * 60_000,
      ),
      placedAt: plan.placedAt,
      cancelReason,
      items,
    });
    if (usePromo && welcome) {
      await connection.query('UPDATE promo_codes SET times_used = times_used + 1 WHERE id = ?', [
        Number(welcome.id),
      ]);
    }

    let previous: OrderStatus | null = null;
    for (const entry of timeline) {
      await insertStatusEvent(connection, {
        orderId,
        fromStatus: previous,
        toStatus: entry.status,
        changedByUserId:
          entry.status === 'PLACED'
            ? Number(customer.id)
            : entry.status === 'CANCELLED'
              ? adminId
              : staffId,
        note: entry.status === 'CANCELLED' ? cancelReason : null,
        createdAt: entry.at,
      });
      // The demo customer gets in-app notifications for today's orders.
      if (plan.live && plan.guest && entry.status !== 'PLACED') {
        const meta = ORDER_STATUS_META[entry.status];
        await insertNotification(connection, {
          userId: Number(customer.id),
          orderId,
          type: 'ORDER_STATUS',
          title: meta.customerTitle,
          body: meta.customerDescription,
          createdAt: entry.at,
        });
      }
      previous = entry.status;
    }
    // Keep updated_at consistent with the last event.
    const last = timeline[timeline.length - 1]!;
    await connection.query('UPDATE orders SET updated_at = ? WHERE id = ?', [last.at, orderId]);
    created += 1;
  }
  return created;
}

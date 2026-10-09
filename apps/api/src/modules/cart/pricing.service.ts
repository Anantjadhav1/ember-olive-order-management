import {
  calculateOrderTotals,
  formatMoney,
  toMinor,
  type AppliedPromoDto,
  type CartLineInput,
  type MenuOptionGroupDto,
  type OrderTotals,
  type PromoRule,
  type QuoteIssue,
  type QuoteLineDto,
  type SelectedOptionDto,
} from '@ember-olive/shared';
import { config } from '../../config/env.js';
import { pool, select, selectOne, type Queryable } from '../../db/pool.js';
import { loadOptionGroups } from '../menu/menu.repository.js';

interface ItemRow {
  id: number;
  slug: string;
  name: string;
  image_url: string | null;
  price: string;
  is_available: number;
  archived_at: Date | null;
  category_active: number;
  prep_time_minutes: number;
}

interface PromoRow {
  id: number;
  code: string;
  description: string | null;
  discount_type: 'PERCENT' | 'FLAT';
  discount_value: string;
  min_subtotal: string;
  max_discount: string | null;
  starts_at: Date | null;
  ends_at: Date | null;
  usage_limit: number | null;
  times_used: number;
  is_active: number;
}

/** A priced line, plus the internal details needed to persist it as an order item. */
export interface PricedLine extends QuoteLineDto {
  specialInstructions: string | null;
  valid: boolean;
}

export interface PricedCart {
  lines: PricedLine[];
  issues: QuoteIssue[];
  totals: OrderTotals;
  promo: (AppliedPromoDto & { id: number }) | null;
  promoError: string | null;
  maxPrepMinutes: number;
}

interface PriceOptions {
  /** Lock the promo row (SELECT … FOR UPDATE) so usage limits hold under concurrency. */
  lockPromo?: boolean;
  now?: Date;
}

const money = (minor: number) =>
  formatMoney(minor, { currency: config.pricing.currency, locale: config.pricing.locale });

function validateOptions(
  line: CartLineInput & { optionIds: number[] },
  itemName: string,
  groups: MenuOptionGroupDto[],
  lineIndex: number,
): { options: SelectedOptionDto[]; issues: QuoteIssue[] } {
  const issues: QuoteIssue[] = [];
  const options: SelectedOptionDto[] = [];
  const chosen = new Set<number>();
  for (const optionId of line.optionIds) {
    if (chosen.has(optionId)) {
      issues.push({
        lineIndex,
        code: 'OPTION_INVALID',
        message: `${itemName}: an option was chosen twice.`,
      });
      continue;
    }
    chosen.add(optionId);
    const group = groups.find((candidate) =>
      candidate.options.some((option) => option.id === optionId),
    );
    const option = group?.options.find((candidate) => candidate.id === optionId);
    if (!group || !option) {
      issues.push({
        lineIndex,
        code: 'OPTION_INVALID',
        message: `The options for ${itemName} have changed. Please remove it and add it again.`,
      });
      continue;
    }
    if (!option.isAvailable) {
      issues.push({
        lineIndex,
        code: 'OPTION_UNAVAILABLE',
        message: `${option.name} is unavailable for ${itemName} right now.`,
      });
      continue;
    }
    options.push({
      id: option.id,
      groupName: group.name,
      name: option.name,
      priceDeltaMinor: option.priceDeltaMinor,
    });
  }
  for (const group of groups) {
    const count = group.options.filter((option) => chosen.has(option.id)).length;
    if (count < group.minSelect) {
      issues.push({
        lineIndex,
        code: 'OPTION_REQUIRED',
        message: `Choose a ${group.name.toLowerCase()} for ${itemName}.`,
      });
    }
    if (count > group.maxSelect) {
      issues.push({
        lineIndex,
        code: 'OPTION_LIMIT',
        message: `${itemName}: choose at most ${group.maxSelect} ${group.name.toLowerCase()}.`,
      });
    }
  }
  return { options, issues };
}

async function resolvePromo(
  code: string,
  subtotalMinor: number,
  db: Queryable,
  { lockPromo, now = new Date() }: PriceOptions,
): Promise<{ rule: PromoRule | null; row: PromoRow | null; error: string | null }> {
  const row = await selectOne<PromoRow>(
    db,
    `SELECT id, code, description, discount_type, discount_value, min_subtotal, max_discount,
            starts_at, ends_at, usage_limit, times_used, is_active
       FROM promo_codes WHERE code = ?${lockPromo ? ' FOR UPDATE' : ''}`,
    [code],
  );
  if (!row || !row.is_active)
    return { rule: null, row: null, error: `“${code}” is not a valid promo code.` };
  if (row.starts_at && row.starts_at > now) {
    return { rule: null, row, error: `“${code}” is not active yet.` };
  }
  if (row.ends_at && row.ends_at <= now)
    return { rule: null, row, error: `“${code}” has expired.` };
  if (row.usage_limit !== null && row.times_used >= row.usage_limit) {
    return { rule: null, row, error: `“${code}” has reached its usage limit.` };
  }
  const minSubtotalMinor = toMinor(row.min_subtotal);
  if (subtotalMinor < minSubtotalMinor) {
    return {
      rule: null,
      row,
      error: `Add ${money(minSubtotalMinor - subtotalMinor)} more to use “${code}”.`,
    };
  }
  return {
    row,
    error: null,
    rule: {
      code: row.code,
      discountType: row.discount_type,
      // PERCENT stores 10.00 for 10% -> 1000 basis points; FLAT stores an amount -> minor units.
      discountValue: toMinor(row.discount_value),
      minSubtotalMinor,
      maxDiscountMinor: row.max_discount === null ? null : toMinor(row.max_discount),
    },
  };
}

/**
 * Prices a cart from the database: current dish prices, current option prices,
 * availability and promo rules. Lines with problems are reported as issues and excluded
 * from the totals. Used by /cart/quote (read-only) and inside the order transaction.
 */
export async function priceCart(
  input: { items: Array<CartLineInput & { optionIds: number[] }>; promoCode?: string | undefined },
  db: Queryable = pool,
  options: PriceOptions = {},
): Promise<PricedCart> {
  const itemIds = [...new Set(input.items.map((line) => line.menuItemId))];
  const rows = itemIds.length
    ? await select<ItemRow>(
        db,
        `SELECT mi.id, mi.slug, mi.name, mi.image_url, mi.price, mi.is_available, mi.archived_at,
                mi.prep_time_minutes, c.is_active AS category_active
           FROM menu_items mi JOIN categories c ON c.id = mi.category_id
          WHERE mi.id IN (?)`,
        [itemIds],
      )
    : [];
  const items = new Map(rows.map((row) => [Number(row.id), row]));
  const groups = await loadOptionGroups(itemIds, db);

  const issues: QuoteIssue[] = [];
  const lines: PricedLine[] = [];
  let maxPrepMinutes = 0;

  input.items.forEach((line, lineIndex) => {
    const item = items.get(line.menuItemId);
    if (!item || item.archived_at || !item.category_active) {
      issues.push({
        lineIndex,
        code: 'ITEM_NOT_FOUND',
        message: 'This dish is no longer on the menu.',
      });
      lines.push({
        lineIndex,
        menuItemId: line.menuItemId,
        slug: item?.slug ?? null,
        name: item?.name ?? 'Unavailable dish',
        imageUrl: item?.image_url ?? null,
        quantity: line.quantity,
        basePriceMinor: 0,
        unitPriceMinor: 0,
        lineTotalMinor: 0,
        options: [],
        isAvailable: false,
        specialInstructions: line.specialInstructions ?? null,
        valid: false,
      });
      return;
    }
    const basePriceMinor = toMinor(item.price);
    const checked = validateOptions(line, item.name, groups.get(Number(item.id)) ?? [], lineIndex);
    const lineIssues = [...checked.issues];
    if (!item.is_available) {
      lineIssues.unshift({
        lineIndex,
        code: 'ITEM_UNAVAILABLE',
        message: `${item.name} is sold out right now.`,
      });
    }
    issues.push(...lineIssues);
    const unitPriceMinor = checked.options.reduce(
      (sum, option) => sum + option.priceDeltaMinor,
      basePriceMinor,
    );
    maxPrepMinutes = Math.max(maxPrepMinutes, Number(item.prep_time_minutes));
    lines.push({
      lineIndex,
      menuItemId: Number(item.id),
      slug: item.slug,
      name: item.name,
      imageUrl: item.image_url,
      quantity: line.quantity,
      basePriceMinor,
      unitPriceMinor,
      lineTotalMinor: unitPriceMinor * line.quantity,
      options: checked.options,
      isAvailable: Boolean(item.is_available),
      specialInstructions: line.specialInstructions ?? null,
      valid: lineIssues.length === 0,
    });
  });

  const validLines = lines.filter((line) => line.valid);
  const subtotalMinor = validLines.reduce((sum, line) => sum + line.lineTotalMinor, 0);

  let promoError: string | null = null;
  let rule: PromoRule | null = null;
  let promoRow: PromoRow | null = null;
  if (input.promoCode) {
    const resolved = await resolvePromo(input.promoCode, subtotalMinor, db, options);
    promoError = resolved.error;
    rule = resolved.rule;
    promoRow = resolved.row;
  }
  const totals = calculateOrderTotals(validLines, config.pricing, rule);
  const promo: PricedCart['promo'] =
    rule && promoRow
      ? {
          id: Number(promoRow.id),
          code: rule.code,
          description: promoRow.description,
          discountMinor: totals.discountMinor,
        }
      : null;

  return { lines, issues, totals, promo, promoError, maxPrepMinutes };
}

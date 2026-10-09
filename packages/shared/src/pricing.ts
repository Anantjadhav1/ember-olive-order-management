import { applyBasisPoints } from './money.js';

/**
 * Pricing rules shared by the cart (estimate) and the API (authoritative).
 * All amounts are integer minor units. The API always recomputes totals from current
 * database prices; client-side results are only ever used for display.
 */

export interface PricingConfig {
  /** Tax rate in basis points: 500 = 5%. Applied after discounts. */
  taxRateBps: number;
  deliveryFeeMinor: number;
  /** Subtotal at or above which delivery is free. Null disables free delivery. */
  freeDeliveryThresholdMinor: number | null;
  /** Orders below this subtotal cannot be placed. */
  minOrderSubtotalMinor: number;
}

export type DiscountType = 'PERCENT' | 'FLAT';

export interface PromoRule {
  code: string;
  discountType: DiscountType;
  /** Basis points for PERCENT (1000 = 10%), minor units for FLAT. */
  discountValue: number;
  minSubtotalMinor: number;
  maxDiscountMinor: number | null;
}

export interface PricedLine {
  unitPriceMinor: number;
  quantity: number;
}

export interface OrderTotals {
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  deliveryFeeMinor: number;
  totalMinor: number;
  meetsMinimum: boolean;
  /** How much more the customer must add to unlock free delivery (0 when unlocked or disabled). */
  amountToFreeDeliveryMinor: number;
  /** How much more the customer must add to reach the minimum order value. */
  amountToMinimumMinor: number;
}

export function unitPriceWithOptions(basePriceMinor: number, optionDeltasMinor: number[]): number {
  return optionDeltasMinor.reduce((sum, delta) => sum + delta, basePriceMinor);
}

export function calculateDiscount(
  subtotalMinor: number,
  promo: PromoRule | null | undefined,
): number {
  if (!promo || subtotalMinor <= 0 || subtotalMinor < promo.minSubtotalMinor) return 0;
  let discount =
    promo.discountType === 'PERCENT'
      ? applyBasisPoints(subtotalMinor, promo.discountValue)
      : promo.discountValue;
  if (promo.maxDiscountMinor !== null) discount = Math.min(discount, promo.maxDiscountMinor);
  return Math.max(0, Math.min(discount, subtotalMinor));
}

export function calculateOrderTotals(
  lines: readonly PricedLine[],
  config: PricingConfig,
  promo?: PromoRule | null,
): OrderTotals {
  const subtotalMinor = lines.reduce((sum, line) => sum + line.unitPriceMinor * line.quantity, 0);
  const discountMinor = calculateDiscount(subtotalMinor, promo);
  const taxableMinor = subtotalMinor - discountMinor;
  const taxMinor = applyBasisPoints(taxableMinor, config.taxRateBps);

  const freeDelivery =
    config.freeDeliveryThresholdMinor !== null &&
    subtotalMinor >= config.freeDeliveryThresholdMinor;
  const deliveryFeeMinor = subtotalMinor === 0 || freeDelivery ? 0 : config.deliveryFeeMinor;

  return {
    subtotalMinor,
    discountMinor,
    taxMinor,
    deliveryFeeMinor,
    totalMinor: taxableMinor + taxMinor + deliveryFeeMinor,
    meetsMinimum: subtotalMinor >= config.minOrderSubtotalMinor,
    amountToFreeDeliveryMinor:
      config.freeDeliveryThresholdMinor === null || freeDelivery
        ? 0
        : config.freeDeliveryThresholdMinor - subtotalMinor,
    amountToMinimumMinor: Math.max(0, config.minOrderSubtotalMinor - subtotalMinor),
  };
}

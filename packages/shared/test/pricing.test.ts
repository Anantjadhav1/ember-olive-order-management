import { describe, expect, it } from 'vitest';
import { calculateDiscount, calculateOrderTotals, type PricingConfig } from '../src/pricing.js';

const config: PricingConfig = {
  taxRateBps: 500,
  deliveryFeeMinor: 4_900,
  freeDeliveryThresholdMinor: 99_900,
  minOrderSubtotalMinor: 19_900,
};

describe('calculateOrderTotals', () => {
  it('adds tax and delivery below the free-delivery threshold', () => {
    const totals = calculateOrderTotals([{ unitPriceMinor: 34_900, quantity: 2 }], config);
    expect(totals).toMatchObject({
      subtotalMinor: 69_800,
      discountMinor: 0,
      taxMinor: 3_490,
      deliveryFeeMinor: 4_900,
      totalMinor: 78_190,
      meetsMinimum: true,
      amountToFreeDeliveryMinor: 30_100,
      amountToMinimumMinor: 0,
    });
  });

  it('waives delivery at the threshold', () => {
    const totals = calculateOrderTotals([{ unitPriceMinor: 99_900, quantity: 1 }], config);
    expect(totals.deliveryFeeMinor).toBe(0);
    expect(totals.amountToFreeDeliveryMinor).toBe(0);
  });

  it('flags orders below the minimum', () => {
    const totals = calculateOrderTotals([{ unitPriceMinor: 9_900, quantity: 1 }], config);
    expect(totals.meetsMinimum).toBe(false);
    expect(totals.amountToMinimumMinor).toBe(10_000);
  });

  it('charges nothing for an empty cart', () => {
    const totals = calculateOrderTotals([], config);
    expect(totals.totalMinor).toBe(0);
    expect(totals.deliveryFeeMinor).toBe(0);
  });

  it('applies tax after the discount', () => {
    const totals = calculateOrderTotals([{ unitPriceMinor: 100_000, quantity: 1 }], config, {
      code: 'TEN',
      discountType: 'PERCENT',
      discountValue: 1_000,
      minSubtotalMinor: 0,
      maxDiscountMinor: null,
    });
    expect(totals.discountMinor).toBe(10_000);
    expect(totals.taxMinor).toBe(4_500);
    expect(totals.totalMinor).toBe(94_500);
  });
});

describe('calculateDiscount', () => {
  it('caps percentage discounts', () => {
    expect(
      calculateDiscount(200_000, {
        code: 'CAP',
        discountType: 'PERCENT',
        discountValue: 2_000,
        minSubtotalMinor: 0,
        maxDiscountMinor: 15_000,
      }),
    ).toBe(15_000);
  });

  it('never discounts more than the subtotal', () => {
    expect(
      calculateDiscount(5_000, {
        code: 'FLAT',
        discountType: 'FLAT',
        discountValue: 10_000,
        minSubtotalMinor: 0,
        maxDiscountMinor: null,
      }),
    ).toBe(5_000);
  });

  it('ignores promos below their minimum subtotal', () => {
    expect(
      calculateDiscount(10_000, {
        code: 'MIN',
        discountType: 'FLAT',
        discountValue: 1_000,
        minSubtotalMinor: 50_000,
        maxDiscountMinor: null,
      }),
    ).toBe(0);
  });
});

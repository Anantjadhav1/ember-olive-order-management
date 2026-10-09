import { describe, expect, it } from 'vitest';
import {
  menuItemInputSchema,
  menuQuerySchema,
  placeOrderSchema,
  registerSchema,
  slugify,
} from '../src/index.js';

describe('registerSchema', () => {
  it('normalises email addresses', () => {
    const result = registerSchema.parse({
      fullName: 'Asha Rao',
      email: '  Asha@Example.COM ',
      password: 'olive-oil-42',
    });
    expect(result.email).toBe('asha@example.com');
  });

  it('rejects weak passwords with a helpful message', () => {
    const result = registerSchema.safeParse({
      fullName: 'Asha Rao',
      email: 'asha@example.com',
      password: 'short',
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('Use at least 8 characters');
  });
});

describe('menuQuerySchema', () => {
  it('parses query-string values', () => {
    const result = menuQuerySchema.parse({
      diet: 'vegan,vegetarian,vegan',
      availableOnly: 'true',
      page: '2',
    });
    expect(result).toMatchObject({
      diet: ['vegan', 'vegetarian'],
      availableOnly: true,
      page: 2,
      pageSize: 12,
      sort: 'popular',
    });
  });

  it('rejects unknown dietary filters', () => {
    expect(menuQuerySchema.safeParse({ diet: 'carnivore' }).success).toBe(false);
  });
});

describe('placeOrderSchema', () => {
  it('strips client-supplied prices from cart lines', () => {
    const result = placeOrderSchema.parse({
      items: [{ menuItemId: 1, quantity: 2, optionIds: [], unitPriceMinor: 1 }],
      contact: { fullName: 'Asha Rao', phone: '+91 98765 43210' },
      delivery: { mode: 'saved', addressId: 3 },
      paymentMethod: 'CASH_ON_DELIVERY',
      idempotencyKey: '7f1c1b8e-1d3a-4a8e-9f5b-2c9d1e0a6b7c',
    });
    expect(result.items[0]).not.toHaveProperty('unitPriceMinor');
  });
});

describe('menuItemInputSchema', () => {
  it('validates option group rules', () => {
    const result = menuItemInputSchema.safeParse({
      categoryId: 1,
      name: 'Test dish',
      shortDescription: 'A short description',
      description: 'A much longer description of the dish.',
      priceMinor: 30_000,
      optionGroups: [
        {
          name: 'Size',
          selectionType: 'SINGLE',
          isRequired: true,
          minSelect: 1,
          maxSelect: 2,
          options: [{ name: 'Regular' }, { name: 'Large' }],
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe('slugify', () => {
  it('creates URL-safe slugs', () => {
    expect(slugify('Charred Lamb & Olive Tapenade!')).toBe('charred-lamb-and-olive-tapenade');
    expect(slugify('Crème brûlée')).toBe('creme-brulee');
  });
});

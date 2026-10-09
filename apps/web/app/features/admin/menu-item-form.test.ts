import { describe, expect, it } from 'vitest';
import {
  menuItemFormSchema,
  toFormPath,
  toMenuItemInput,
  type MenuItemFormValues,
} from './menu-item-form';

const values = (overrides: Partial<MenuItemFormValues> = {}): MenuItemFormValues => ({
  categoryId: '2',
  name: 'Ember Margherita',
  slug: '',
  shortDescription: 'San Marzano, fior di latte, basil.',
  description: 'Wood-fired at 450°C with San Marzano tomatoes, fior di latte and basil.',
  price: '549.50',
  imageUrl: '',
  imageAlt: '',
  isVegetarian: true,
  isVegan: false,
  isGlutenFree: false,
  spiceLevel: '0',
  allergens: 'Gluten, MILK, ',
  calories: '',
  prepTimeMinutes: '18',
  isAvailable: true,
  isFeatured: false,
  isChefSpecial: false,
  optionGroups: [
    {
      name: 'Size',
      selectionType: 'SINGLE',
      isRequired: true,
      minSelect: '1',
      maxSelect: '3',
      options: [
        { name: '10"', price: '', isDefault: true, isAvailable: true },
        { name: '12"', price: '120', isDefault: false, isAvailable: true },
      ],
    },
  ],
  ...overrides,
});

describe('toMenuItemInput', () => {
  it('converts the text form into the API payload', () => {
    const input = toMenuItemInput(values());
    expect(input).toMatchObject({
      categoryId: 2,
      slug: undefined,
      priceMinor: 54950,
      imageUrl: null,
      allergens: ['gluten', 'milk'],
      calories: null,
      prepTimeMinutes: 18,
    });
    // Single-choice groups always allow exactly one pick; a blank option price is free.
    const [size] = input.optionGroups ?? [];
    expect(size).toMatchObject({ maxSelect: 1, minSelect: 1 });
    expect(size?.options.map((option) => option.priceDeltaMinor)).toEqual([0, 12000]);
  });

  it('turns unparseable prices into NaN instead of guessing', () => {
    expect(toMenuItemInput(values({ price: '3.999' })).priceMinor).toBeNaN();
    expect(toMenuItemInput(values({ price: '12,00' })).priceMinor).toBeNaN();
    expect(toMenuItemInput(values({ price: '' })).priceMinor).toBeNaN();
  });
});

describe('toFormPath', () => {
  it('maps API money fields back to the price inputs', () => {
    expect(toFormPath('priceMinor')).toBe('price');
    expect(toFormPath('optionGroups.0.options.1.priceDeltaMinor')).toBe(
      'optionGroups.0.options.1.price',
    );
    expect(toFormPath('name')).toBe('name');
  });
});

describe('menuItemFormSchema', () => {
  const issuesFor = (form: MenuItemFormValues) => {
    const result = menuItemFormSchema.safeParse(form);
    return result.success
      ? []
      : result.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        }));
  };

  it('accepts a valid dish', () => {
    expect(issuesFor(values())).toEqual([]);
  });

  it('explains badly formatted prices on the field that holds them', () => {
    const form = values({ price: '3.999' });
    form.optionGroups[0]!.options[1]!.price = 'abc';
    const issues = issuesFor(form);
    expect(issues).toContainEqual({
      path: 'price',
      message: expect.stringMatching(/up to two decimals/),
    });
    expect(issues).toContainEqual({
      path: 'optionGroups.0.options.1.price',
      message: expect.stringMatching(/up to two decimals/),
    });
  });

  it('reuses the API rules for everything else', () => {
    const issues = issuesFor(values({ price: '0', name: '' }));
    expect(issues.map((issue) => issue.path)).toEqual(expect.arrayContaining(['price', 'name']));
  });
});

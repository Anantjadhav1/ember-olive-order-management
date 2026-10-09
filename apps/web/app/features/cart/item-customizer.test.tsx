import type { MenuItemDetailDto } from '@ember-olive/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/render';
import { ItemCustomizer } from './item-customizer';

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

const pizza: MenuItemDetailDto = {
  id: 10,
  slug: 'margherita-dop',
  name: 'Margherita DOP',
  shortDescription: 'Tomato, fior di latte, basil.',
  description: 'The classic.',
  priceMinor: 54_900,
  imageUrl: null,
  imageAlt: null,
  category: { id: 2, name: 'Wood-Fired Pizza', slug: 'wood-fired-pizza' },
  isVegetarian: true,
  isVegan: false,
  isGlutenFree: false,
  spiceLevel: 0,
  isAvailable: true,
  isFeatured: true,
  isChefSpecial: false,
  hasOptions: true,
  orderCount: 0,
  allergens: ['gluten', 'dairy'],
  calories: 820,
  prepTimeMinutes: 12,
  optionGroups: [
    {
      id: 1,
      name: 'Size',
      selectionType: 'SINGLE',
      isRequired: true,
      minSelect: 1,
      maxSelect: 1,
      options: [
        { id: 11, name: '10" Personal', priceDeltaMinor: 0, isDefault: true, isAvailable: true },
        {
          id: 12,
          name: '12" Classic',
          priceDeltaMinor: 12_000,
          isDefault: false,
          isAvailable: true,
        },
      ],
    },
    {
      id: 2,
      name: 'Extras',
      selectionType: 'MULTIPLE',
      isRequired: false,
      minSelect: 0,
      maxSelect: 2,
      options: [
        {
          id: 21,
          name: 'Extra burrata',
          priceDeltaMinor: 12_000,
          isDefault: false,
          isAvailable: true,
        },
        { id: 22, name: 'Chilli oil', priceDeltaMinor: 4_000, isDefault: false, isAvailable: true },
        { id: 23, name: 'Truffle', priceDeltaMinor: 9_000, isDefault: false, isAvailable: false },
      ],
    },
  ],
};

describe('ItemCustomizer', () => {
  it('updates the live price and adds the configured dish to the cart', async () => {
    const user = userEvent.setup();
    const onAdded = vi.fn();
    const { store } = renderWithProviders(<ItemCustomizer item={pizza} onAdded={onAdded} />);

    expect(screen.getByRole('button', { name: /add to cart/i })).toHaveTextContent('₹549');
    await user.click(screen.getByRole('radio', { name: /12" Classic/ }));
    await user.click(screen.getByRole('checkbox', { name: /Extra burrata/ }));
    await user.click(screen.getByRole('button', { name: /increase quantity/i }));
    expect(screen.getByRole('button', { name: /add to cart/i })).toHaveTextContent('₹1,578');

    await user.click(screen.getByRole('button', { name: /add to cart/i }));
    const [line] = store.getState().cart.lines;
    expect(line).toMatchObject({ menuItemId: 10, quantity: 2, unitPriceMinor: 78_900 });
    expect(line?.options.map((option) => option.id)).toEqual([12, 21]);
    expect(onAdded).toHaveBeenCalledOnce();
  });

  it('disables unavailable options and enforces the maximum', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ItemCustomizer item={pizza} />);
    expect(screen.getByRole('checkbox', { name: /Truffle/ })).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /Extra burrata/ }));
    await user.click(screen.getByRole('checkbox', { name: /Chilli oil/ }));
    // Two of two chosen: nothing else can be picked.
    expect(screen.getByRole('checkbox', { name: /Truffle/ })).toBeDisabled();
  });

  it('blocks sold-out dishes', () => {
    renderWithProviders(<ItemCustomizer item={{ ...pizza, isAvailable: false }} />);
    expect(screen.getByRole('button', { name: /sold out today/i })).toBeDisabled();
  });
});

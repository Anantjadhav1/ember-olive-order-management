import type { MenuItemDetailDto } from '@ember-olive/shared';
import { describe, expect, it } from 'vitest';
import { defaultSelection, summariseSelection, toggleOption } from './customization';

const pizza = {
  id: 1,
  priceMinor: 54_900,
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
        { id: 21, name: 'Burrata', priceDeltaMinor: 12_000, isDefault: false, isAvailable: true },
        { id: 22, name: 'Chilli oil', priceDeltaMinor: 4_000, isDefault: false, isAvailable: true },
        { id: 23, name: 'Truffle', priceDeltaMinor: 9_000, isDefault: false, isAvailable: false },
      ],
    },
  ],
} as unknown as MenuItemDetailDto;

describe('item customisation', () => {
  it('pre-selects default options', () => {
    expect(defaultSelection(pizza)).toEqual({ 1: [11], 2: [] });
  });

  it('prices the selected options on top of the base price', () => {
    let selection = defaultSelection(pizza);
    selection = toggleOption(selection, pizza.optionGroups[0]!, 12);
    selection = toggleOption(selection, pizza.optionGroups[1]!, 21);
    const summary = summariseSelection(pizza, selection);
    expect(summary.unitPriceMinor).toBe(54_900 + 12_000 + 12_000);
    expect(summary.options.map((option) => option.name)).toEqual(['12" Classic', 'Burrata']);
    expect(summary.isValid).toBe(true);
  });

  it('enforces the maximum number of choices', () => {
    const extras = pizza.optionGroups[1]!;
    let selection = defaultSelection(pizza);
    selection = toggleOption(selection, extras, 21);
    selection = toggleOption(selection, extras, 22);
    selection = toggleOption(selection, extras, 23);
    expect(selection[2]).toEqual([21, 22]);
  });

  it('reports missing required choices', () => {
    const summary = summariseSelection(pizza, { 1: [], 2: [] });
    expect(summary.isValid).toBe(false);
    expect(summary.errors[1]).toBe('Choose a size');
  });
});

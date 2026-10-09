import type { MenuItemDetailDto, MenuOptionGroupDto } from '@ember-olive/shared';
import { unitPriceWithOptions } from '@ember-olive/shared';
import type { CartOption } from '~/store/cart-slice';

/** Selected option ids per option-group id. */
export type Selection = Record<number, number[]>;

export function defaultSelection(item: Pick<MenuItemDetailDto, 'optionGroups'>): Selection {
  const selection: Selection = {};
  for (const group of item.optionGroups) {
    const available = group.options.filter((option) => option.isAvailable);
    let chosen = available.filter((option) => option.isDefault).map((option) => option.id);
    if (
      chosen.length === 0 &&
      group.selectionType === 'SINGLE' &&
      group.isRequired &&
      available[0]
    ) {
      chosen = [available[0].id];
    }
    selection[group.id] = chosen.slice(0, group.maxSelect);
  }
  return selection;
}

export function toggleOption(
  selection: Selection,
  group: MenuOptionGroupDto,
  optionId: number,
): Selection {
  const current = selection[group.id] ?? [];
  if (group.selectionType === 'SINGLE') {
    // Optional single-choice groups can be cleared by choosing the same option again.
    const next = current[0] === optionId && !group.isRequired ? [] : [optionId];
    return { ...selection, [group.id]: next };
  }
  if (current.includes(optionId)) {
    return { ...selection, [group.id]: current.filter((id) => id !== optionId) };
  }
  if (current.length >= group.maxSelect) return selection;
  return { ...selection, [group.id]: [...current, optionId] };
}

export interface SelectionSummary {
  unitPriceMinor: number;
  options: CartOption[];
  /** Validation messages keyed by option-group id. */
  errors: Record<number, string>;
  isValid: boolean;
}

export function summariseSelection(
  item: MenuItemDetailDto,
  selection: Selection,
): SelectionSummary {
  const options: CartOption[] = [];
  const errors: Record<number, string> = {};
  for (const group of item.optionGroups) {
    const chosenIds = selection[group.id] ?? [];
    const chosen = group.options.filter(
      (option) => chosenIds.includes(option.id) && option.isAvailable,
    );
    if (chosen.length < group.minSelect) {
      errors[group.id] =
        group.minSelect === 1
          ? `Choose a ${group.name.toLowerCase()}`
          : `Choose at least ${group.minSelect}`;
    }
    for (const option of chosen) {
      options.push({
        id: option.id,
        groupName: group.name,
        name: option.name,
        priceDeltaMinor: option.priceDeltaMinor,
      });
    }
  }
  return {
    unitPriceMinor: unitPriceWithOptions(
      item.priceMinor,
      options.map((option) => option.priceDeltaMinor),
    ),
    options,
    errors,
    isValid: Object.keys(errors).length === 0,
  };
}

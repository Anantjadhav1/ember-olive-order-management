import { describe, expect, it } from 'vitest';
import {
  addLine,
  cartSlice,
  createLineId,
  hydrateCart,
  removeLine,
  selectCartCount,
  selectCartEstimateMinor,
  setPromoCode,
  setQuantity,
  type AddLinePayload,
  type CartState,
} from './cart-slice';

const reducer = cartSlice.reducer;
const initial: CartState = { lines: [], promoCode: null, hydrated: true };

const margherita: AddLinePayload = {
  menuItemId: 10,
  slug: 'margherita-dop',
  name: 'Margherita DOP',
  imageUrl: null,
  basePriceMinor: 54_900,
  unitPriceMinor: 66_900,
  quantity: 1,
  options: [{ id: 2, groupName: 'Size', name: '12" Classic', priceDeltaMinor: 12_000 }],
};

describe('cart slice', () => {
  it('merges identical dishes and options into one line', () => {
    let state = reducer(initial, addLine(margherita));
    state = reducer(state, addLine({ ...margherita, quantity: 2 }));
    expect(state.lines).toHaveLength(1);
    expect(state.lines[0]?.quantity).toBe(3);
  });

  it('keeps different option combinations on separate lines', () => {
    let state = reducer(initial, addLine(margherita));
    state = reducer(state, addLine({ ...margherita, options: [] }));
    expect(state.lines).toHaveLength(2);
  });

  it('treats special instructions as part of the line identity', () => {
    expect(createLineId(1, [3, 1])).toBe(createLineId(1, [1, 3]));
    expect(createLineId(1, [1], 'no onions')).not.toBe(createLineId(1, [1]));
  });

  it('clamps quantities to the allowed range and removes at zero', () => {
    let state = reducer(initial, addLine({ ...margherita, quantity: 50 }));
    expect(state.lines[0]?.quantity).toBe(20);
    const lineId = state.lines[0]!.lineId;
    state = reducer(state, setQuantity({ lineId, quantity: 0 }));
    expect(state.lines).toHaveLength(0);
  });

  it('computes the item count and local estimate', () => {
    let state = reducer(initial, addLine({ ...margherita, quantity: 2 }));
    state = reducer(state, addLine({ ...margherita, options: [], unitPriceMinor: 54_900 }));
    expect(selectCartCount({ cart: state })).toBe(3);
    expect(selectCartEstimateMinor({ cart: state })).toBe(66_900 * 2 + 54_900);
  });

  it('removes lines and normalises promo codes', () => {
    let state = reducer(initial, addLine(margherita));
    state = reducer(state, removeLine(state.lines[0]!.lineId));
    state = reducer(state, setPromoCode('  ember10 '));
    expect(state.lines).toEqual([]);
    expect(state.promoCode).toBe('EMBER10');
  });

  it('marks the cart hydrated when restoring from storage', () => {
    const state = reducer(
      { lines: [], promoCode: null, hydrated: false },
      hydrateCart({ lines: [], promoCode: null }),
    );
    expect(state.hydrated).toBe(true);
  });
});

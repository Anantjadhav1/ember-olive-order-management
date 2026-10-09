import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { MAX_CART_LINES, MAX_LINE_QUANTITY } from '@ember-olive/shared';

/**
 * The cart is client state: it records what the guest intends to order. Prices stored
 * here are snapshots used only for instant feedback. The authoritative totals always come
 * from the API's /cart/quote endpoint, and the API recalculates everything at checkout.
 */
export interface CartOption {
  id: number;
  groupName: string;
  name: string;
  priceDeltaMinor: number;
}

export interface CartLine {
  lineId: string;
  menuItemId: number;
  slug: string;
  name: string;
  imageUrl: string | null;
  basePriceMinor: number;
  unitPriceMinor: number;
  quantity: number;
  options: CartOption[];
  specialInstructions?: string;
}

export interface CartState {
  lines: CartLine[];
  promoCode: string | null;
  /** False until the persisted cart has been read from localStorage after hydration. */
  hydrated: boolean;
}

const initialState: CartState = { lines: [], promoCode: null, hydrated: false };

/** Two lines with the same dish, options and notes are merged into one. */
export function createLineId(menuItemId: number, optionIds: number[], instructions?: string) {
  const options = [...optionIds].sort((a, b) => a - b).join('.');
  const note = (instructions ?? '').trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < note.length; i += 1) hash = (hash * 31 + note.charCodeAt(i)) | 0;
  return `${menuItemId}:${options}:${note ? (hash >>> 0).toString(36) : ''}`;
}

export type AddLinePayload = Omit<CartLine, 'lineId'>;

const clampQuantity = (quantity: number) => Math.max(1, Math.min(MAX_LINE_QUANTITY, quantity));

export const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addLine(state, action: PayloadAction<AddLinePayload>) {
      const line = action.payload;
      const lineId = createLineId(
        line.menuItemId,
        line.options.map((option) => option.id),
        line.specialInstructions,
      );
      const existing = state.lines.find((candidate) => candidate.lineId === lineId);
      if (existing) {
        existing.quantity = clampQuantity(existing.quantity + line.quantity);
        existing.unitPriceMinor = line.unitPriceMinor;
        existing.basePriceMinor = line.basePriceMinor;
        return;
      }
      if (state.lines.length >= MAX_CART_LINES) return;
      state.lines.push({ ...line, lineId, quantity: clampQuantity(line.quantity) });
    },
    setQuantity(state, action: PayloadAction<{ lineId: string; quantity: number }>) {
      const line = state.lines.find((candidate) => candidate.lineId === action.payload.lineId);
      if (!line) return;
      if (action.payload.quantity <= 0) {
        state.lines = state.lines.filter((candidate) => candidate.lineId !== line.lineId);
      } else {
        line.quantity = clampQuantity(action.payload.quantity);
      }
    },
    removeLine(state, action: PayloadAction<string>) {
      state.lines = state.lines.filter((line) => line.lineId !== action.payload);
    },
    removeLines(state, action: PayloadAction<string[]>) {
      const ids = new Set(action.payload);
      state.lines = state.lines.filter((line) => !ids.has(line.lineId));
    },
    /** Refreshes price snapshots after the API reports current prices. */
    syncLinePrices(
      state,
      action: PayloadAction<
        Array<{ lineId: string; unitPriceMinor: number; basePriceMinor: number }>
      >,
    ) {
      for (const update of action.payload) {
        const line = state.lines.find((candidate) => candidate.lineId === update.lineId);
        if (line) {
          line.unitPriceMinor = update.unitPriceMinor;
          line.basePriceMinor = update.basePriceMinor;
        }
      }
    },
    setPromoCode(state, action: PayloadAction<string | null>) {
      state.promoCode = action.payload ? action.payload.trim().toUpperCase() : null;
    },
    clearCart(state) {
      state.lines = [];
      state.promoCode = null;
    },
    hydrateCart(state, action: PayloadAction<{ lines: CartLine[]; promoCode: string | null }>) {
      state.lines = action.payload.lines.slice(0, MAX_CART_LINES);
      state.promoCode = action.payload.promoCode;
      state.hydrated = true;
    },
  },
});

export const {
  addLine,
  setQuantity,
  removeLine,
  removeLines,
  syncLinePrices,
  setPromoCode,
  clearCart,
  hydrateCart,
} = cartSlice.actions;

export interface CartRootState {
  cart: CartState;
}

export const selectCartLines = (state: CartRootState) => state.cart.lines;
export const selectCartHydrated = (state: CartRootState) => state.cart.hydrated;
export const selectPromoCode = (state: CartRootState) => state.cart.promoCode;
export const selectCartCount = (state: CartRootState) =>
  state.cart.lines.reduce((sum, line) => sum + line.quantity, 0);
export const selectCartEstimateMinor = (state: CartRootState) =>
  state.cart.lines.reduce((sum, line) => sum + line.unitPriceMinor * line.quantity, 0);

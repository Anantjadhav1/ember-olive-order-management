import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface UiState {
  cartOpen: boolean;
  mobileNavOpen: boolean;
  /** Incremented whenever something is added to the cart; drives the cart badge animation. */
  cartPulse: number;
}

const initialState: UiState = { cartOpen: false, mobileNavOpen: false, cartPulse: 0 };

export const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setCartOpen(state, action: PayloadAction<boolean>) {
      state.cartOpen = action.payload;
      if (action.payload) state.mobileNavOpen = false;
    },
    setMobileNavOpen(state, action: PayloadAction<boolean>) {
      state.mobileNavOpen = action.payload;
    },
    pulseCart(state) {
      state.cartPulse += 1;
    },
  },
});

export const { setCartOpen, setMobileNavOpen, pulseCart } = uiSlice.actions;

export const selectCartOpen = (state: { ui: UiState }) => state.ui.cartOpen;
export const selectMobileNavOpen = (state: { ui: UiState }) => state.ui.mobileNavOpen;
export const selectCartPulse = (state: { ui: UiState }) => state.ui.cartPulse;

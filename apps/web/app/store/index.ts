import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { cartSlice } from './cart-slice';
import { persistCart } from './persistence';
import { uiSlice } from './ui-slice';

export function makeStore() {
  return configureStore({
    reducer: {
      cart: cartSlice.reducer,
      ui: uiSlice.reducer,
    },
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppStore = useStore.withTypes<AppStore>();

/**
 * Writes the cart to localStorage whenever it changes (after the persisted copy has been
 * hydrated, so the initial empty server-rendered state never overwrites a saved cart).
 */
export function subscribeCartPersistence(store: AppStore) {
  let previous = store.getState().cart;
  return store.subscribe(() => {
    const { cart } = store.getState();
    if (cart === previous) return;
    previous = cart;
    if (cart.hydrated) persistCart(cart);
  });
}

import { useEffect } from 'react';
import { useAppDispatch, useAppStore, subscribeCartPersistence } from '~/store';
import { hydrateCart } from '~/store/cart-slice';
import { CART_STORAGE_KEY, loadPersistedCart } from '~/store/persistence';

/**
 * Restores the saved cart after hydration (so server and client markup match), keeps
 * localStorage up to date, and syncs the cart between open tabs.
 */
export function CartPersistence() {
  const dispatch = useAppDispatch();
  const store = useAppStore();

  useEffect(() => {
    dispatch(hydrateCart(loadPersistedCart()));
    const unsubscribe = subscribeCartPersistence(store);
    const onStorage = (event: StorageEvent) => {
      if (event.key === CART_STORAGE_KEY) dispatch(hydrateCart(loadPersistedCart()));
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', onStorage);
    };
  }, [dispatch, store]);

  return null;
}

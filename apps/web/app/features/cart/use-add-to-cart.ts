import { useCallback } from 'react';
import { toast } from 'sonner';
import { useAppDispatch } from '~/store';
import { addLine, type AddLinePayload } from '~/store/cart-slice';
import { pulseCart, setCartOpen } from '~/store/ui-slice';

/** Adds a line to the cart and gives immediate, accessible feedback (toast + badge bump). */
export function useAddToCart() {
  const dispatch = useAppDispatch();
  return useCallback(
    (payload: AddLinePayload) => {
      dispatch(addLine(payload));
      dispatch(pulseCart());
      toast.success(`${payload.quantity} × ${payload.name} added to your cart`, {
        action: { label: 'View cart', onClick: () => dispatch(setCartOpen(true)) },
      });
    },
    [dispatch],
  );
}

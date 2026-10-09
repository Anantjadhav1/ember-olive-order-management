import type { OrderDetailDto } from '@ember-olive/shared';
import { useCallback } from 'react';
import { toast } from 'sonner';
import { useAppDispatch } from '~/store';
import { addLine } from '~/store/cart-slice';
import { pulseCart, setCartOpen } from '~/store/ui-slice';

/**
 * "Order again": copies a past order's dishes and options back into the cart. The cart's
 * server quote then re-checks prices and availability, so nothing stale can be ordered.
 */
export function useReorder() {
  const dispatch = useAppDispatch();
  return useCallback(
    (order: OrderDetailDto) => {
      let added = 0;
      for (const item of order.items) {
        if (!item.menuItemId || !item.slug) continue;
        dispatch(
          addLine({
            menuItemId: item.menuItemId,
            slug: item.slug,
            name: item.name,
            imageUrl: item.imageUrl,
            basePriceMinor: item.basePriceMinor,
            unitPriceMinor: item.unitPriceMinor,
            quantity: item.quantity,
            options: item.options.filter((option) => option.id > 0),
            specialInstructions: item.specialInstructions ?? undefined,
          }),
        );
        added += 1;
      }
      if (added) {
        dispatch(pulseCart());
        dispatch(setCartOpen(true));
        toast.success('Added to your cart', {
          description: 'Prices are re-checked before you pay.',
        });
      } else {
        toast.error('These dishes are no longer on the menu.');
      }
    },
    [dispatch],
  );
}

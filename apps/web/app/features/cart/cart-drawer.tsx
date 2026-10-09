import { useQuery } from '@tanstack/react-query';
import { ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router';
import { Button } from '~/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '~/components/ui/sheet';
import { publicConfigQuery } from '~/features/menu/queries';
import { getErrorMessage } from '~/lib/api/errors';
import { plural } from '~/lib/utils';
import { useAppDispatch, useAppSelector } from '~/store';
import { selectCartCount, selectCartLines } from '~/store/cart-slice';
import { selectCartOpen, setCartOpen } from '~/store/ui-slice';
import { CartLineItem } from './cart-line-item';
import { OrderSummary } from './order-summary';
import { useCartQuote } from './use-cart-quote';

export function CartDrawer() {
  const dispatch = useAppDispatch();
  const open = useAppSelector(selectCartOpen);
  const lines = useAppSelector(selectCartLines);
  const count = useAppSelector(selectCartCount);
  const { quote, isPending, isError, error } = useCartQuote();
  const { data: config } = useQuery(publicConfigQuery());
  const close = () => dispatch(setCartOpen(false));

  return (
    <Sheet open={open} onOpenChange={(value) => dispatch(setCartOpen(value))}>
      <SheetContent
        side="right"
        className="max-w-[28rem]"
        aria-describedby="cart-drawer-description"
      >
        <SheetHeader className="border-b border-sand-300">
          <SheetTitle>Your order</SheetTitle>
          <SheetDescription id="cart-drawer-description">
            {lines.length ? plural(count, 'item') : 'Nothing here yet'}
          </SheetDescription>
        </SheetHeader>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
            <div className="flex size-20 items-center justify-center rounded-full bg-sand">
              <ShoppingBag className="size-8 text-charcoal-600" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <p className="font-display text-display-sm">Your cart is empty</p>
              <p className="text-sm text-charcoal-600">
                The hearth is hot. Pick something wonderful.
              </p>
            </div>
            <Button asChild variant="ember" size="lg" onClick={close}>
              <Link to="/menu">Browse the menu</Link>
            </Button>
          </div>
        ) : (
          <>
            <ul
              className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-5"
              data-lenis-prevent
            >
              <AnimatePresence initial={false}>
                {lines.map((line, index) => (
                  <motion.li
                    key={line.lineId}
                    layout
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
                    transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                  >
                    <CartLineItem
                      line={line}
                      quoteLine={quote?.lines[index]}
                      issues={quote?.issues.filter((issue) => issue.lineIndex === index)}
                      onNavigate={close}
                    />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            <div className="space-y-4 border-t border-sand-300 bg-paper px-6 py-5">
              {isError ? (
                <p role="alert" className="text-sm text-destructive">
                  {getErrorMessage(error, 'We could not price your cart right now.')}
                </p>
              ) : (
                <OrderSummary
                  quote={quote}
                  isLoading={isPending}
                  freeDeliveryThresholdMinor={config?.freeDeliveryThresholdMinor}
                  taxRateBps={config?.taxRateBps}
                />
              )}
              <div className="grid grid-cols-2 gap-3">
                <Button asChild variant="outline" onClick={close}>
                  <Link to="/cart">View cart</Link>
                </Button>
                <Button asChild variant="ember" onClick={close}>
                  <Link to="/checkout">Checkout</Link>
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

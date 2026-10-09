import { ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'motion/react';
import { useEffect } from 'react';
import { useHydrated } from '~/hooks/use-hydrated';
import { cn } from '~/lib/utils';
import { useAppDispatch, useAppSelector } from '~/store';
import { selectCartCount } from '~/store/cart-slice';
import { selectCartPulse, setCartOpen } from '~/store/ui-slice';

export function CartButton({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const dispatch = useAppDispatch();
  const hydrated = useHydrated();
  const count = useAppSelector(selectCartCount);
  const pulse = useAppSelector(selectCartPulse);
  const reduceMotion = useReducedMotion();
  const [scope, animate] = useAnimate<HTMLButtonElement>();
  const visibleCount = hydrated ? count : 0;

  // A small "bump" whenever something is added, so guests notice the cart changed.
  useEffect(() => {
    if (pulse === 0 || reduceMotion || !scope.current) return;
    const controls = animate(
      scope.current,
      { scale: [1, 1.12, 0.96, 1] },
      { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
    );
    return () => controls.stop();
  }, [pulse, reduceMotion, animate, scope]);

  return (
    <button
      ref={scope}
      type="button"
      onClick={() => dispatch(setCartOpen(true))}
      aria-label={`Open cart, ${visibleCount} ${visibleCount === 1 ? 'item' : 'items'}`}
      aria-haspopup="dialog"
      data-testid="cart-button"
      className={cn(
        'relative inline-flex h-11 items-center gap-2 rounded-full pr-4 pl-3.5 text-sm font-semibold transition-colors',
        tone === 'dark'
          ? 'bg-charcoal-950 text-ivory hover:bg-charcoal-800'
          : 'bg-ivory text-charcoal-950 hover:bg-white',
      )}
    >
      <ShoppingBag className="size-4.5" aria-hidden="true" />
      <span className="hidden sm:inline">Cart</span>
      <span className="relative inline-flex min-w-5 justify-center tabular-nums" aria-hidden="true">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={visibleCount}
            initial={{ y: -12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 12, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className={cn(
              'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[0.7rem] font-bold',
              visibleCount > 0
                ? 'bg-ember-400 text-charcoal-950'
                : tone === 'dark'
                  ? 'bg-white/15'
                  : 'bg-charcoal-950/10',
            )}
          >
            {visibleCount}
          </motion.span>
        </AnimatePresence>
      </span>
    </button>
  );
}

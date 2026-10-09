import { z } from 'zod';
import type { CartLine, CartState } from './cart-slice';

const STORAGE_KEY = 'ember-olive:cart:v1';

const storedLineSchema = z.object({
  lineId: z.string().max(200),
  menuItemId: z.number().int().positive(),
  slug: z.string().max(140),
  name: z.string().max(120),
  imageUrl: z.string().max(500).nullable(),
  basePriceMinor: z.number().int().min(0),
  unitPriceMinor: z.number().int().min(0),
  quantity: z.number().int().min(1).max(20),
  options: z
    .array(
      z.object({
        id: z.number().int().positive(),
        groupName: z.string().max(80),
        name: z.string().max(80),
        priceDeltaMinor: z.number().int().min(0),
      }),
    )
    .max(30),
  specialInstructions: z.string().max(200).optional(),
});

const storedCartSchema = z.object({
  version: z.literal(1),
  lines: z.array(storedLineSchema).max(50),
  promoCode: z.string().max(32).nullable(),
});

/** Reads the persisted cart. Corrupt or outdated data is discarded instead of crashing. */
export function loadPersistedCart(): { lines: CartLine[]; promoCode: string | null } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { lines: [], promoCode: null };
    const parsed = storedCartSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : { lines: [], promoCode: null };
  } catch {
    return { lines: [], promoCode: null };
  }
}

export function persistCart(cart: Pick<CartState, 'lines' | 'promoCode'>) {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, lines: cart.lines, promoCode: cart.promoCode }),
    );
  } catch {
    // Storage can be full or disabled (private mode); the cart still works in memory.
  }
}

export const CART_STORAGE_KEY = STORAGE_KEY;

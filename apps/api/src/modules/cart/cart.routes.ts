import { cartQuoteSchema, type CartQuoteInput, type QuoteDto } from '@ember-olive/shared';
import { Router, type RequestHandler } from 'express';
import { validate } from '../../lib/validation.js';
import { priceCart } from './pricing.service.js';

/**
 * POST /cart/quote: server-verified pricing for a cart held in the browser. It has no
 * side effects (nothing is stored), so it works for signed-out visitors too.
 */
const quote: RequestHandler = async (req, res) => {
  const input = req.body as CartQuoteInput & { items: Array<{ optionIds: number[] }> };
  const priced = await priceCart(input as Parameters<typeof priceCart>[0]);
  const body: QuoteDto = {
    lines: priced.lines.map(({ specialInstructions: _notes, valid: _valid, ...line }) => line),
    totals: priced.totals,
    promo: priced.promo
      ? {
          code: priced.promo.code,
          description: priced.promo.description,
          discountMinor: priced.promo.discountMinor,
        }
      : null,
    promoError: priced.promoError,
    issues: priced.issues,
    canCheckout:
      priced.issues.length === 0 && priced.lines.length > 0 && priced.totals.meetsMinimum,
  };
  res.json({ data: body });
};

export const cartRouter = Router();
cartRouter.post('/quote', validate('body', cartQuoteSchema), quote);

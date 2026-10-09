import type { PublicConfigDto } from '@ember-olive/shared';
import { Router } from 'express';
import { config } from '../../config/env.js';

/**
 * Pricing rules the storefront needs to show estimates (tax rate, delivery fee, free
 * delivery threshold, minimum order). The API remains the authority: it recalculates
 * every total with the same rules at checkout.
 */
export const configRouter = Router();

configRouter.get('/', (_req, res) => {
  const body: PublicConfigDto = {
    currency: config.pricing.currency,
    locale: config.pricing.locale,
    taxRateBps: config.pricing.taxRateBps,
    deliveryFeeMinor: config.pricing.deliveryFeeMinor,
    freeDeliveryThresholdMinor: config.pricing.freeDeliveryThresholdMinor,
    minOrderSubtotalMinor: config.pricing.minOrderSubtotalMinor,
    estimatedDeliveryMinutes: config.pricing.estimatedDeliveryMinutes,
  };
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ data: body });
});

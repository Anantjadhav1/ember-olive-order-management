import { z } from 'zod';
import { ORDER_STATUSES, PAYMENT_METHODS } from '../order-status.js';
import { addressInputSchema } from './address.js';
import { isoDateSchema, personNameSchema, phoneSchema } from './common.js';

export const MAX_CART_LINES = 30;
export const MAX_LINE_QUANTITY = 20;

/**
 * A cart line as sent by the browser. Note that it carries no prices: anything else the
 * client sends (names, prices, totals) is stripped and recalculated on the server.
 */
export const cartLineInputSchema = z.object({
  menuItemId: z.number().int().positive(),
  quantity: z
    .number()
    .int()
    .min(1, 'Quantity must be at least 1')
    .max(MAX_LINE_QUANTITY, `You can order at most ${MAX_LINE_QUANTITY} of one dish`),
  optionIds: z.array(z.number().int().positive()).max(30).default([]),
  specialInstructions: z
    .string()
    .trim()
    .max(200, 'Keep instructions under 200 characters')
    .optional()
    .transform((value) => value || undefined),
});
export type CartLineInput = z.input<typeof cartLineInputSchema>;

const promoCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .max(32, 'Promo code is too long')
  .regex(/^[A-Z0-9_-]*$/, 'Promo codes use letters and numbers only')
  .optional()
  .transform((value) => value || undefined);

export const cartQuoteSchema = z.object({
  items: z.array(cartLineInputSchema).max(MAX_CART_LINES, 'Your cart has too many lines'),
  promoCode: promoCodeSchema,
});
export type CartQuoteInput = z.input<typeof cartQuoteSchema>;

export const deliverySchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('saved'), addressId: z.number().int().positive() }),
  z.object({
    mode: z.literal('new'),
    address: addressInputSchema,
    saveAddress: z.boolean().default(false),
  }),
]);

export const placeOrderSchema = z.object({
  items: z
    .array(cartLineInputSchema)
    .min(1, 'Your cart is empty')
    .max(MAX_CART_LINES, 'Your cart has too many lines'),
  promoCode: promoCodeSchema,
  contact: z.object({
    fullName: personNameSchema,
    phone: phoneSchema,
  }),
  delivery: deliverySchema,
  deliveryInstructions: z
    .string()
    .trim()
    .max(500, 'Keep instructions under 500 characters')
    .optional()
    .transform((value) => value || undefined),
  paymentMethod: z.enum(PAYMENT_METHODS),
  /** Generated once per checkout attempt so a double-submit cannot create two orders. */
  idempotencyKey: z.uuid('Invalid idempotency key'),
});
export type PlaceOrderInput = z.input<typeof placeOrderSchema>;
export type PlaceOrderData = z.output<typeof placeOrderSchema>;

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: z
    .string()
    .trim()
    .max(255, 'Keep notes under 255 characters')
    .optional()
    .transform((value) => value || undefined),
});
export type UpdateOrderStatusInput = z.input<typeof updateOrderStatusSchema>;

export const cancelOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Tell us briefly why the order is being cancelled')
    .max(255, 'Keep the reason under 255 characters'),
});
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;

export const orderNumberParamSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^EO-[A-Z0-9]{4,12}$/, 'Invalid order number'),
});

export const customerOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

const statusList = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((raw) => {
    if (raw === undefined) return [];
    const parts = (Array.isArray(raw) ? raw : raw.split(',')).map((part) => part.trim());
    return [...new Set(parts.filter(Boolean))];
  })
  .pipe(z.array(z.enum([...ORDER_STATUSES, 'ACTIVE'])));

export const staffOrdersQuerySchema = z
  .object({
    status: statusList,
    search: z.string().trim().toUpperCase().max(20).optional(),
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
    sort: z.enum(['newest', 'oldest']).default('newest'),
    page: z.coerce.number().int().min(1).max(1_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    error: 'The start date must be before the end date',
    path: ['from'],
  });
export type StaffOrdersQuery = z.output<typeof staffOrdersQuerySchema>;

export const DASHBOARD_RANGES = ['today', '7d', '30d'] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number];
export const dashboardQuerySchema = z.object({
  range: z.enum(DASHBOARD_RANGES).default('7d'),
});

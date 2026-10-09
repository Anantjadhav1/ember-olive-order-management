import { z } from 'zod';
import { personNameSchema, phoneSchema } from './common.js';

export const addressInputSchema = z.object({
  label: z.string().trim().min(1, 'Give this address a label').max(40, 'Use at most 40 characters'),
  recipientName: personNameSchema,
  phone: phoneSchema,
  line1: z
    .string()
    .trim()
    .min(3, 'Enter the street address')
    .max(160, 'Use at most 160 characters'),
  line2: z
    .string()
    .trim()
    .max(160, 'Use at most 160 characters')
    .optional()
    .transform((value) => (value ? value : undefined)),
  city: z.string().trim().min(2, 'Enter the city').max(80, 'Use at most 80 characters'),
  state: z.string().trim().min(2, 'Enter the state').max(80, 'Use at most 80 characters'),
  postalCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9][A-Za-z0-9 -]{2,10}$/, 'Enter a valid postal code'),
  isDefault: z.boolean().optional().default(false),
});

export type AddressInput = z.input<typeof addressInputSchema>;
export type AddressData = z.output<typeof addressInputSchema>;

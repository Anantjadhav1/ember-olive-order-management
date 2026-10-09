import { z } from 'zod';
import { moneyMinorSchema, queryBooleanSchema, slugSchema } from './common.js';

export const DIETARY_FILTERS = ['vegetarian', 'vegan', 'gluten-free'] as const;
export type DietaryFilter = (typeof DIETARY_FILTERS)[number];

export const MENU_SORTS = ['popular', 'price-asc', 'price-desc', 'name'] as const;
export type MenuSort = (typeof MENU_SORTS)[number];

const commaList = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((raw) => {
      if (raw === undefined) return [] as T[number][];
      const parts = (Array.isArray(raw) ? raw : raw.split(','))
        .map((part) => part.trim())
        .filter(Boolean);
      return [...new Set(parts)];
    })
    .pipe(z.array(z.enum(values)));

export const menuQuerySchema = z.object({
  search: z.string().trim().max(80, 'Search is too long').optional(),
  category: slugSchema.optional(),
  diet: commaList(DIETARY_FILTERS),
  sort: z.enum(MENU_SORTS).default('popular'),
  availableOnly: queryBooleanSchema.optional().default(false),
  featured: queryBooleanSchema.optional(),
  chefSpecial: queryBooleanSchema.optional(),
  page: z.coerce.number().int().min(1).max(1_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
});
export type MenuQuery = z.output<typeof menuQuerySchema>;
export type MenuQueryInput = z.input<typeof menuQuerySchema>;

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, 'Enter a category name').max(80, 'Use at most 80 characters'),
  slug: slugSchema.optional(),
  description: z
    .string()
    .trim()
    .max(500, 'Use at most 500 characters')
    .nullable()
    .optional()
    .transform((value) => value || null),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  isActive: z.boolean().default(true),
});
export type CategoryInput = z.input<typeof categoryInputSchema>;
export type CategoryData = z.output<typeof categoryInputSchema>;

export const SELECTION_TYPES = ['SINGLE', 'MULTIPLE'] as const;
export type SelectionType = (typeof SELECTION_TYPES)[number];

export const menuOptionInputSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(1, 'Name the option').max(80, 'Use at most 80 characters'),
  priceDeltaMinor: moneyMinorSchema.default(0),
  isDefault: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
});

export const menuOptionGroupInputSchema = z
  .object({
    id: z.number().int().positive().optional(),
    name: z.string().trim().min(1, 'Name the option group').max(80, 'Use at most 80 characters'),
    selectionType: z.enum(SELECTION_TYPES),
    isRequired: z.boolean().default(false),
    minSelect: z.number().int().min(0).max(20).default(0),
    maxSelect: z.number().int().min(1).max(20).default(1),
    options: z.array(menuOptionInputSchema).min(1, 'Add at least one option').max(20),
  })
  .superRefine((group, ctx) => {
    if (group.selectionType === 'SINGLE' && group.maxSelect !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxSelect'],
        message: 'Single-choice groups allow exactly one selection',
      });
    }
    if (group.minSelect > group.maxSelect) {
      ctx.addIssue({
        code: 'custom',
        path: ['minSelect'],
        message: 'Minimum cannot exceed maximum',
      });
    }
    if (group.maxSelect > group.options.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxSelect'],
        message: 'Maximum cannot exceed the number of options',
      });
    }
    if (group.isRequired && group.minSelect < 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['minSelect'],
        message: 'Required groups need a minimum of at least 1',
      });
    }
    const defaults = group.options.filter((option) => option.isDefault).length;
    if (defaults > group.maxSelect) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'Too many default options for this group',
      });
    }
    const names = group.options.map((option) => option.name.toLowerCase());
    if (new Set(names).size !== names.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'Option names must be unique within a group',
      });
    }
  });

const imageUrlSchema = z
  .string()
  .trim()
  .max(500, 'Use at most 500 characters')
  .refine((value) => value.startsWith('/') || /^https:\/\/[^\s]+$/.test(value), {
    error: 'Use a site path such as /media/dishes/name.webp or an https:// URL',
  });

export const menuItemInputSchema = z
  .object({
    categoryId: z.number({ error: 'Choose a category' }).int().positive('Choose a category'),
    name: z.string().trim().min(2, 'Enter a dish name').max(120, 'Use at most 120 characters'),
    slug: slugSchema.optional(),
    shortDescription: z
      .string()
      .trim()
      .min(10, 'Write at least 10 characters')
      .max(255, 'Use at most 255 characters'),
    description: z
      .string()
      .trim()
      .min(20, 'Write at least 20 characters')
      .max(4_000, 'Use at most 4000 characters'),
    priceMinor: moneyMinorSchema.refine((value) => value > 0, {
      error: 'Price must be above zero',
    }),
    imageUrl: imageUrlSchema.nullable().default(null),
    imageAlt: z.string().trim().max(255, 'Use at most 255 characters').nullable().default(null),
    isVegetarian: z.boolean().default(false),
    isVegan: z.boolean().default(false),
    isGlutenFree: z.boolean().default(false),
    spiceLevel: z.number().int().min(0).max(3).default(0),
    allergens: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
    calories: z.number().int().min(0).max(5_000).nullable().default(null),
    prepTimeMinutes: z.number().int().min(1).max(240).default(15),
    isAvailable: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    isChefSpecial: z.boolean().default(false),
    optionGroups: z.array(menuOptionGroupInputSchema).max(10).default([]),
  })
  .superRefine((item, ctx) => {
    if (item.isVegan && !item.isVegetarian) {
      ctx.addIssue({
        code: 'custom',
        path: ['isVegetarian'],
        message: 'Vegan dishes must also be marked vegetarian',
      });
    }
    const names = item.optionGroups.map((group) => group.name.toLowerCase());
    if (new Set(names).size !== names.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['optionGroups'],
        message: 'Option group names must be unique',
      });
    }
  });
export type MenuItemInput = z.input<typeof menuItemInputSchema>;
export type MenuItemData = z.output<typeof menuItemInputSchema>;

export const availabilitySchema = z.object({ isAvailable: z.boolean() });

export const adminMenuQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  availability: z.enum(['all', 'available', 'unavailable']).default('all'),
  includeArchived: queryBooleanSchema.optional().default(false),
  page: z.coerce.number().int().min(1).max(1_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type AdminMenuQuery = z.output<typeof adminMenuQuerySchema>;

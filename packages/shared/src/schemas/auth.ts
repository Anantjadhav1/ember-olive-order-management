import { z } from 'zod';
import { ROLES } from '../roles.js';
import { emailSchema, passwordSchema, personNameSchema, phoneSchema } from './common.js';

export const registerSchema = z.object({
  fullName: personNameSchema,
  email: emailSchema,
  phone: phoneSchema.optional(),
  password: passwordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(128, 'Password is too long'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const updateProfileSchema = z.object({
  fullName: personNameSchema,
  phone: phoneSchema.nullable(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password').max(128),
    newPassword: passwordSchema,
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    error: 'Choose a password you have not used here before',
    path: ['newPassword'],
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const adminUpdateUserSchema = z
  .object({
    role: z.enum(ROLES).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => value.role !== undefined || value.isActive !== undefined, {
    error: 'Provide a role or an active flag to update',
  });
export type AdminUpdateUserInput = z.infer<typeof adminUpdateUserSchema>;

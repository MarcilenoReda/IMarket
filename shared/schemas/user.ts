import { z } from 'zod';
import { imageUrlSchema, optionalText, phoneSchema, requiredText } from './common.js';

export const updateProfileSchema = z.object({
  name: requiredText('Name', 80, 2),
  phone: phoneSchema.optional().or(z.literal('').transform(() => undefined)),
  bio: optionalText('Bio', 500),
  avatarUrl: imageUrlSchema.optional().or(z.literal('').transform(() => undefined)),
});
export type UpdateProfileInput = z.input<typeof updateProfileSchema>;

export const addressSchema = z.object({
  label: requiredText('Label', 40),
  fullName: requiredText('Full name', 80, 2),
  phone: phoneSchema,
  line1: requiredText('Address line 1', 160, 3),
  line2: optionalText('Address line 2', 160),
  city: requiredText('City', 80, 2),
  province: requiredText('Province', 80, 2),
  postalCode: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z -]{3,12}$/, 'Enter a valid postal code.'),
  country: z.string().trim().length(2, 'Use a 2-letter country code.').toUpperCase().default('PH'),
  isDefault: z.boolean().default(false),
});
export type AddressInput = z.input<typeof addressSchema>;

export const becomeSellerSchema = z.object({
  storeName: requiredText('Store name', 80, 3),
  bio: optionalText('Store bio', 1000),
  location: optionalText('Location', 120),
});
export type BecomeSellerInput = z.input<typeof becomeSellerSchema>;
export const updateSellerProfileSchema = becomeSellerSchema;

export const changeEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
  currentPassword: z.string().min(1, 'Enter your current password to confirm.').max(72),
});
export type ChangeEmailInput = z.input<typeof changeEmailSchema>;

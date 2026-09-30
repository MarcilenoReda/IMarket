import { z } from 'zod';
import { LIMITS, PRODUCT_CONDITIONS, PRODUCT_SORTS } from '../constants.js';
import {
  imageUrlSchema,
  optionalText,
  paginationSchema,
  requiredText,
  uuidSchema,
} from './common.js';

const money = z.coerce
  .number({ invalid_type_error: 'Price must be a number.' })
  .positive('Price must be greater than zero.')
  .max(10_000_000, 'Price is too large.')
  .refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6, {
    message: 'Price can have at most 2 decimals.',
  })
  .transform((v) => Math.round(v * 100) / 100);

export const productImageInputSchema = z.object({
  url: imageUrlSchema,
  storageKey: z.string().max(255).optional(),
  provider: z.enum(['external', 'local', 'cloudinary', 'seed']).default('external'),
  alt: optionalText('Alt text', 160),
});
export type ProductImageInput = z.input<typeof productImageInputSchema>;

const tagSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(24, 'Tags must be 24 characters or fewer.')
  .regex(/^[a-z0-9][a-z0-9 -]*$/, 'Tags can contain letters, numbers, spaces and dashes.');

export const productBaseSchema = z.object({
  title: requiredText('Product name', 120, 3),
  description: requiredText('Description', 5000, 20),
  price: money,
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantity must be a number.' })
    .int('Quantity must be a whole number.')
    .min(0, 'Quantity cannot be negative.')
    .max(100_000, 'Quantity is too large.'),
  categoryId: uuidSchema,
  condition: z.enum(PRODUCT_CONDITIONS, { errorMap: () => ({ message: 'Select a condition.' }) }),
  location: optionalText('Location', 120),
  tags: z
    .array(tagSchema)
    .max(LIMITS.maxTagsPerProduct, `Up to ${LIMITS.maxTagsPerProduct} tags.`)
    .default([])
    .transform((tags) => Array.from(new Set(tags))),
  isActive: z.boolean().default(true),
  images: z
    .array(productImageInputSchema)
    .min(1, 'Add at least one image.')
    .max(LIMITS.maxImagesPerProduct, `Up to ${LIMITS.maxImagesPerProduct} images.`),
});

export const createProductSchema = productBaseSchema;
export type CreateProductInput = z.input<typeof createProductSchema>;

export const updateProductSchema = productBaseSchema.partial();
export type UpdateProductInput = z.input<typeof updateProductSchema>;

export const inventorySchema = z.object({
  quantity: z.coerce.number().int().min(0, 'Quantity cannot be negative.').max(100_000),
});
export const toggleActiveSchema = z.object({ isActive: z.boolean() });

const optionalNumber = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? undefined : v),
  z.coerce.number().min(0).max(10_000_000).optional(),
);

export const productQuerySchema = paginationSchema
  .extend({
    q: z.string().trim().max(100).optional(),
    category: z.string().trim().max(60).optional(), // category slug
    seller: uuidSchema.optional(),
    minPrice: optionalNumber,
    maxPrice: optionalNumber,
    condition: z
      .union([z.enum(PRODUCT_CONDITIONS), z.array(z.enum(PRODUCT_CONDITIONS))])
      .optional()
      .transform((v) => (v === undefined ? undefined : Array.isArray(v) ? v : [v])),
    minRating: z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : v),
      z.coerce.number().min(0).max(5).optional(),
    ),
    inStock: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === 'true')),
    sort: z.enum(PRODUCT_SORTS).default('newest'),
    exclude: uuidSchema.optional(),
  })
  .refine((d) => d.minPrice === undefined || d.maxPrice === undefined || d.minPrice <= d.maxPrice, {
    path: ['maxPrice'],
    message: 'Max price must be greater than min price.',
  });
export type ProductQuery = z.infer<typeof productQuerySchema>;

export const sellerProductQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  status: z.enum(['all', 'active', 'inactive', 'low_stock', 'out_of_stock']).default('all'),
  sort: z
    .enum(['newest', 'oldest', 'price_asc', 'price_desc', 'stock_asc', 'stock_desc', 'title'])
    .default('newest'),
});
export type SellerProductQuery = z.infer<typeof sellerProductQuerySchema>;

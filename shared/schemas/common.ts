import { z } from 'zod';
import { LIMITS } from '../constants.js';

export const uuidSchema = z.string().uuid({ message: 'Invalid identifier.' });
export const idParamSchema = z.object({ id: uuidSchema });

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(LIMITS.pageSizeMax).default(LIMITS.pageSizeDefault),
});

/** Trims and collapses whitespace; rejects empty strings. */
export const requiredText = (label: string, max: number, min = 1) =>
  z
    .string({ required_error: `${label} is required.` })
    .trim()
    .min(min, min <= 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

export const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .optional()
    .or(z.literal('').transform(() => undefined));

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s-]{7,20}$/, 'Enter a valid phone number.');

export const httpUrlSchema = z
  .string()
  .trim()
  .url('Enter a valid URL.')
  .refine((v) => /^https?:\/\//i.test(v) || v.startsWith('/'), 'URL must use http or https.');

/** Accepts absolute http(s) URLs or site-relative paths (e.g. /seed/foo.webp, /uploads/x.png). */
export const imageUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (v) => /^https?:\/\/[^\s]+$/i.test(v) || /^\/(seed|uploads)\/[\w./-]+$/.test(v),
    'Enter a valid image URL.',
  );

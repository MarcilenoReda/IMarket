import { z } from 'zod';
import { ROLES, USER_STATUSES } from '../constants.js';
import { optionalText, paginationSchema, requiredText } from './common.js';

export const adminUserQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  role: z.enum(ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
});

export const adminUpdateUserStatusSchema = z.object({
  status: z.enum(USER_STATUSES),
});

export const adminProductQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  status: z.enum(['all', 'active', 'inactive', 'deleted']).default('all'),
});

export const categorySchema = z.object({
  name: requiredText('Name', 60, 2),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes.')
    .max(60),
  description: optionalText('Description', 255),
  icon: z.string().trim().max(40).optional(),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
});
export type CategoryInput = z.input<typeof categorySchema>;

export const reportRangeSchema = z.object({
  days: z.coerce.number().int().min(7).max(365).default(30),
});

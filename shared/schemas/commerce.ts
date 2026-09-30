import { z } from 'zod';
import { LIMITS, ORDER_STATUSES, PAYMENT_METHODS } from '../constants.js';
import { optionalText, paginationSchema, uuidSchema } from './common.js';

export const addCartItemSchema = z.object({
  productId: uuidSchema,
  quantity: z.coerce.number().int().min(1).max(LIMITS.maxCartQuantityPerItem).default(1),
});
export type AddCartItemInput = z.input<typeof addCartItemSchema>;

export const updateCartItemSchema = z.object({
  quantity: z.coerce
    .number()
    .int()
    .min(1, 'Quantity must be at least 1.')
    .max(LIMITS.maxCartQuantityPerItem),
});

export const checkoutSchema = z.object({
  addressId: uuidSchema,
  paymentMethod: z.enum(PAYMENT_METHODS),
  note: optionalText('Order note', 500),
  /** Demo-only switch that makes the mock provider decline, to exercise the failure path. */
  simulatePaymentFailure: z.boolean().default(false),
});
export type CheckoutInput = z.input<typeof checkoutSchema>;

export const orderQuerySchema = paginationSchema.extend({
  status: z.enum(ORDER_STATUSES).optional(),
  q: z.string().trim().max(40).optional(),
});
export type OrderQuery = z.infer<typeof orderQuerySchema>;

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: optionalText('Note', 255),
});

export const createReviewSchema = z.object({
  orderItemId: uuidSchema,
  rating: z.coerce.number().int().min(1, 'Choose a rating.').max(5),
  comment: optionalText('Comment', 2000),
});
export type CreateReviewInput = z.input<typeof createReviewSchema>;

export const startConversationSchema = z.object({
  productId: uuidSchema,
  body: z.string().trim().min(1, 'Write a message.').max(2000),
});
export const sendMessageSchema = z.object({
  body: z.string().trim().min(1, 'Write a message.').max(2000),
});

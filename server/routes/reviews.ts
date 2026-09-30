import { Hono } from 'hono';
import { createReviewSchema } from '../../shared/schemas/commerce.js';
import { currentUser, requireActive, requireAuth } from '../middleware/auth.js';
import { created } from '../lib/http.js';
import { body } from '../lib/validate.js';
import { createReview } from '../services/review.service.js';
import type { AppEnv } from '../types.js';

export const reviewRoutes = new Hono<AppEnv>();

reviewRoutes.post('/', requireAuth, requireActive, async (c) => {
  const input = await body(c, createReviewSchema);
  const review = await createReview(currentUser(c).id, input);
  return created(c, { id: review.id, rating: review.rating });
});

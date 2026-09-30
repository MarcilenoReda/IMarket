import { Hono } from 'hono';
import { idParamSchema, paginationSchema } from '../../shared/schemas/common.js';
import {
  createProductSchema,
  inventorySchema,
  productQuerySchema,
  toggleActiveSchema,
  updateProductSchema,
} from '../../shared/schemas/product.js';
import {
  currentUser,
  requireActive,
  requireAuth,
  requireSeller,
  sellerIdOf,
} from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { created, ok, paginated } from '../lib/http.js';
import { body, params, query } from '../lib/validate.js';
import * as products from '../services/product.service.js';
import * as reviews from '../services/review.service.js';
import type { AppEnv } from '../types.js';

export const productRoutes = new Hono<AppEnv>();

const publicCache = (c: { header: (k: string, v: string) => void }) =>
  c.header('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=120');

productRoutes.get('/', async (c) => {
  const q = query(c, productQuerySchema);
  const { items, meta } = await products.listProducts(q);
  if (!c.get('user')) publicCache(c);
  return paginated(c, items, meta);
});

productRoutes.get('/home', async (c) => ok(c, await products.getHomeFeed(c.get('user')?.id)));

productRoutes.get('/:id', async (c) => {
  const { id } = params(c, idParamSchema);
  return ok(c, await products.getProductDetail(id, c.get('user')));
});

productRoutes.get('/:id/related', async (c) => {
  const { id } = params(c, idParamSchema);
  return ok(c, await products.getRelatedProducts(id));
});

productRoutes.get('/:id/reviews', async (c) => {
  const { id } = params(c, idParamSchema);
  const { page, pageSize } = query(c, paginationSchema);
  const result = await reviews.listProductReviews(id, page, Math.min(pageSize, 20));
  return c.json({
    success: true as const,
    data: result.items,
    meta: result.meta,
    distribution: result.distribution,
  });
});

const writeLimiter = rateLimit({ name: 'product-write', limit: 60, windowSec: 60 });

productRoutes.post('/', requireAuth, requireActive, requireSeller, writeLimiter, async (c) => {
  const input = await body(c, createProductSchema);
  return created(c, await products.createProduct(sellerIdOf(c), input));
});

productRoutes.patch('/:id', requireAuth, requireActive, requireSeller, writeLimiter, async (c) => {
  const { id } = params(c, idParamSchema);
  const input = await body(c, updateProductSchema);
  return ok(c, await products.updateProduct(currentUser(c), id, input));
});

productRoutes.patch('/:id/inventory', requireAuth, requireActive, requireSeller, async (c) => {
  const { id } = params(c, idParamSchema);
  const { quantity } = await body(c, inventorySchema);
  return ok(c, await products.updateInventory(currentUser(c), id, quantity));
});

productRoutes.patch('/:id/status', requireAuth, requireActive, requireSeller, async (c) => {
  const { id } = params(c, idParamSchema);
  const { isActive } = await body(c, toggleActiveSchema);
  return ok(c, await products.setActive(currentUser(c), id, isActive));
});

productRoutes.delete('/:id', requireAuth, requireSeller, async (c) => {
  const { id } = params(c, idParamSchema);
  await products.deleteProduct(currentUser(c), id);
  return ok(c, { deleted: true });
});

import { Hono } from 'hono';
import { idParamSchema } from '../../shared/schemas/common.js';
import { orderQuerySchema, updateOrderStatusSchema } from '../../shared/schemas/commerce.js';
import { sellerProductQuerySchema } from '../../shared/schemas/product.js';
import { reportRangeSchema } from '../../shared/schemas/admin.js';
import { updateSellerProfileSchema } from '../../shared/schemas/user.js';
import { currentUser, requireAuth, requireSeller, sellerIdOf } from '../middleware/auth.js';
import { ok, paginated } from '../lib/http.js';
import { body, params, query } from '../lib/validate.js';
import * as orders from '../services/order.service.js';
import * as products from '../services/product.service.js';
import * as sellers from '../services/seller.service.js';
import { toSellerProduct } from '../serializers/product.js';
import { sellerStats } from '../services/stats.service.js';
import type { AppEnv } from '../types.js';

/** Authenticated seller workspace: /api/seller/* */
export const sellerRoutes = new Hono<AppEnv>();
sellerRoutes.use('*', requireAuth, requireSeller);

sellerRoutes.get('/stats', async (c) => {
  const { days } = query(c, reportRangeSchema);
  return ok(c, await sellerStats(sellerIdOf(c), days));
});

sellerRoutes.get('/profile', async (c) => ok(c, await sellers.getSellerProfile(sellerIdOf(c))));

sellerRoutes.patch('/profile', async (c) => {
  const input = await body(c, updateSellerProfileSchema);
  await sellers.updateSellerProfile(sellerIdOf(c), input);
  return ok(c, await sellers.getSellerProfile(sellerIdOf(c)));
});

sellerRoutes.get('/products', async (c) => {
  const q = query(c, sellerProductQuerySchema);
  const { items, meta } = await products.listSellerProducts(sellerIdOf(c), q);
  return paginated(c, items, meta);
});

/** Ownership-checked fetch used by the edit form. */
sellerRoutes.get('/products/:id', async (c) => {
  const { id } = params(c, idParamSchema);
  return ok(c, toSellerProduct(await products.getOwnedProduct(currentUser(c), id)));
});

sellerRoutes.get('/orders', async (c) => {
  const q = query(c, orderQuerySchema);
  const { items, meta } = await orders.listSellerOrders(sellerIdOf(c), q);
  return paginated(c, items, meta);
});

sellerRoutes.patch('/orders/:id/status', async (c) => {
  const { id } = params(c, idParamSchema);
  const { status, note } = await body(c, updateOrderStatusSchema);
  return ok(c, await orders.updateStatusAsSeller(currentUser(c), id, status, note));
});

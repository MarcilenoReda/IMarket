import { Hono } from 'hono';
import { idParamSchema, paginationSchema } from '../../shared/schemas/common.js';
import { ok, pageMeta } from '../lib/http.js';
import { params, query } from '../lib/validate.js';
import * as sellers from '../services/seller.service.js';
import type { AppEnv } from '../types.js';

/** Public seller storefront endpoints. */
export const sellerPublicRoutes = new Hono<AppEnv>();

sellerPublicRoutes.get('/:id', async (c) => {
  const { id } = params(c, idParamSchema);
  return ok(c, await sellers.getSellerProfile(id));
});

sellerPublicRoutes.get('/:id/reviews', async (c) => {
  const { id } = params(c, idParamSchema);
  const { page, pageSize } = query(c, paginationSchema);
  const size = Math.min(pageSize, 20);
  const { items, total } = await sellers.listSellerReviews(id, page, size);
  return c.json({ success: true as const, data: items, meta: pageMeta(page, size, total) });
});

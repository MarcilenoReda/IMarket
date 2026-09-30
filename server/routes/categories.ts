import { Hono } from 'hono';
import { ok } from '../lib/http.js';
import { listCategories } from '../services/category.service.js';
import type { AppEnv } from '../types.js';

export const categoryRoutes = new Hono<AppEnv>();

categoryRoutes.get('/', async (c) => {
  c.header('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  return ok(c, await listCategories());
});

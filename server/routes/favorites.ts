import { Hono } from 'hono';
import { z } from 'zod';
import { paginationSchema, uuidSchema } from '../../shared/schemas/common.js';
import { currentUser, requireAuth } from '../middleware/auth.js';
import { created, ok, paginated } from '../lib/http.js';
import { body, params, query } from '../lib/validate.js';
import * as favorites from '../services/favorite.service.js';
import type { AppEnv } from '../types.js';

export const favoriteRoutes = new Hono<AppEnv>();
favoriteRoutes.use('*', requireAuth);

favoriteRoutes.get('/', async (c) => {
  const { page, pageSize } = query(c, paginationSchema);
  const { items, meta } = await favorites.listFavorites(currentUser(c).id, page, pageSize);
  return paginated(c, items, meta);
});

favoriteRoutes.get('/ids', async (c) => ok(c, await favorites.favoriteIds(currentUser(c).id)));

favoriteRoutes.post('/', async (c) => {
  const { productId } = await body(c, z.object({ productId: uuidSchema }));
  await favorites.addFavorite(currentUser(c).id, productId);
  return created(c, { productId, favorited: true });
});

favoriteRoutes.delete('/:productId', async (c) => {
  const { productId } = params(c, z.object({ productId: uuidSchema }));
  await favorites.removeFavorite(currentUser(c).id, productId);
  return ok(c, { productId, favorited: false });
});

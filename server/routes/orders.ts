import { Hono } from 'hono';
import { idParamSchema } from '../../shared/schemas/common.js';
import { checkoutSchema, orderQuerySchema } from '../../shared/schemas/commerce.js';
import { currentUser, requireActive, requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { created, ok, paginated } from '../lib/http.js';
import { body, params, query } from '../lib/validate.js';
import { checkout } from '../services/checkout.service.js';
import * as orders from '../services/order.service.js';
import type { AppEnv } from '../types.js';

export const orderRoutes = new Hono<AppEnv>();
orderRoutes.use('*', requireAuth);

/** POST /api/orders — checkout the current cart. */
orderRoutes.post(
  '/',
  requireActive,
  rateLimit({ name: 'checkout', limit: 10, windowSec: 60 }),
  async (c) => {
    const input = await body(c, checkoutSchema);
    return created(c, await checkout(currentUser(c).id, input));
  },
);

orderRoutes.get('/', async (c) => {
  const q = query(c, orderQuerySchema);
  const { items, meta } = await orders.listBuyerOrders(currentUser(c).id, q);
  return paginated(c, items, meta);
});

orderRoutes.get('/:id', async (c) => {
  const { id } = params(c, idParamSchema);
  return ok(c, await orders.getOrderFor(currentUser(c), id));
});

orderRoutes.post('/:id/cancel', async (c) => {
  const { id } = params(c, idParamSchema);
  return ok(c, await orders.cancelByBuyer(currentUser(c), id));
});

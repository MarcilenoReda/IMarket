import { Hono } from 'hono';
import { idParamSchema } from '../../shared/schemas/common.js';
import { addCartItemSchema, updateCartItemSchema } from '../../shared/schemas/commerce.js';
import { currentUser, requireActive, requireAuth } from '../middleware/auth.js';
import { ok } from '../lib/http.js';
import { body, params } from '../lib/validate.js';
import * as cart from '../services/cart.service.js';
import type { AppEnv } from '../types.js';

export const cartRoutes = new Hono<AppEnv>();
cartRoutes.use('*', requireAuth);

cartRoutes.get('/', async (c) => ok(c, await cart.getCart(currentUser(c).id)));

cartRoutes.post('/items', requireActive, async (c) => {
  const { productId, quantity } = await body(c, addCartItemSchema);
  return ok(c, await cart.addItem(currentUser(c).id, productId, quantity), 201);
});

cartRoutes.patch('/items/:id', requireActive, async (c) => {
  const { id } = params(c, idParamSchema);
  const { quantity } = await body(c, updateCartItemSchema);
  return ok(c, await cart.updateItem(currentUser(c).id, id, quantity));
});

cartRoutes.delete('/items/:id', async (c) => {
  const { id } = params(c, idParamSchema);
  return ok(c, await cart.removeItem(currentUser(c).id, id));
});

cartRoutes.delete('/', async (c) => ok(c, await cart.clearCart(currentUser(c).id)));

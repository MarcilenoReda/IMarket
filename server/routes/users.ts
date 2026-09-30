import { Hono } from 'hono';
import { idParamSchema } from '../../shared/schemas/common.js';
import {
  addressSchema,
  becomeSellerSchema,
  changeEmailSchema,
  updateProfileSchema,
} from '../../shared/schemas/user.js';
import { currentUser, requireActive, requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { created, ok } from '../lib/http.js';
import { body, params } from '../lib/validate.js';
import * as account from '../services/account.service.js';
import * as sellers from '../services/seller.service.js';
import * as auth from '../services/auth.service.js';
import type { AppEnv } from '../types.js';

export const userRoutes = new Hono<AppEnv>();
userRoutes.use('*', requireAuth);

userRoutes.patch('/me', async (c) => {
  const input = await body(c, updateProfileSchema);
  return ok(c, { user: await account.updateProfile(currentUser(c).id, input) });
});

userRoutes.post(
  '/me/email',
  rateLimit({ name: 'change-email', limit: 5, windowSec: 900 }),
  async (c) => {
    const input = await body(c, changeEmailSchema);
    return ok(c, { user: await account.changeEmail(currentUser(c).id, input) });
  },
);

userRoutes.get('/me/addresses', async (c) => ok(c, await account.listAddresses(currentUser(c).id)));

userRoutes.post('/me/addresses', async (c) => {
  const input = await body(c, addressSchema);
  return created(c, await account.createAddress(currentUser(c).id, input));
});

userRoutes.patch('/me/addresses/:id', async (c) => {
  const { id } = params(c, idParamSchema);
  const input = await body(c, addressSchema);
  return ok(c, await account.updateAddress(currentUser(c).id, id, input));
});

userRoutes.delete('/me/addresses/:id', async (c) => {
  const { id } = params(c, idParamSchema);
  await account.deleteAddress(currentUser(c).id, id);
  return ok(c, { deleted: true });
});

/** Any active user can open a store. */
userRoutes.post('/me/become-seller', requireActive, async (c) => {
  const input = await body(c, becomeSellerSchema);
  await sellers.becomeSeller(currentUser(c).id, input);
  return created(c, { user: await auth.getMe(currentUser(c).id) });
});

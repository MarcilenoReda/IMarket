import { Hono } from 'hono';
import { idParamSchema } from '../../shared/schemas/common.js';
import {
  adminProductQuerySchema,
  adminUpdateUserStatusSchema,
  adminUserQuerySchema,
  categorySchema,
  reportRangeSchema,
} from '../../shared/schemas/admin.js';
import { orderQuerySchema, updateOrderStatusSchema } from '../../shared/schemas/commerce.js';
import { toggleActiveSchema } from '../../shared/schemas/product.js';
import { currentUser, requireAuth, requireRole } from '../middleware/auth.js';
import { created, ok, paginated } from '../lib/http.js';
import { body, params, query } from '../lib/validate.js';
import * as admin from '../services/admin.service.js';
import * as categories from '../services/category.service.js';
import * as orders from '../services/order.service.js';
import { adminReports, adminStats } from '../services/stats.service.js';
import type { AppEnv } from '../types.js';

export const adminRoutes = new Hono<AppEnv>();
adminRoutes.use('*', requireAuth, requireRole('ADMIN'));

adminRoutes.get('/stats', async (c) => {
  const { days } = query(c, reportRangeSchema);
  return ok(c, await adminStats(days));
});

adminRoutes.get('/reports', async (c) => {
  const { days } = query(c, reportRangeSchema);
  return ok(c, await adminReports(days));
});

// Users
adminRoutes.get('/users', async (c) => {
  const { items, meta } = await admin.listUsers(query(c, adminUserQuerySchema));
  return paginated(c, items, meta);
});
adminRoutes.get('/users/:id', async (c) => ok(c, await admin.getUser(params(c, idParamSchema).id)));
adminRoutes.patch('/users/:id/status', async (c) => {
  const { id } = params(c, idParamSchema);
  const { status } = await body(c, adminUpdateUserStatusSchema);
  return ok(c, await admin.setUserStatus(currentUser(c), id, status));
});
adminRoutes.post('/users/:id/promote-seller', async (c) =>
  ok(c, await admin.promoteToSeller(params(c, idParamSchema).id)),
);

// Products (moderation)
adminRoutes.get('/products', async (c) => {
  const { items, meta } = await admin.listAdminProducts(query(c, adminProductQuerySchema));
  return paginated(c, items, meta);
});
adminRoutes.patch('/products/:id/status', async (c) => {
  const { id } = params(c, idParamSchema);
  const { isActive } = await body(c, toggleActiveSchema);
  return ok(c, await admin.moderateProduct(id, isActive));
});

// Orders
adminRoutes.get('/orders', async (c) => {
  const { items, meta } = await orders.listAllOrders(query(c, orderQuerySchema));
  return paginated(c, items, meta);
});
adminRoutes.patch('/orders/:id/status', async (c) => {
  const { id } = params(c, idParamSchema);
  const { status, note } = await body(c, updateOrderStatusSchema);
  return ok(c, await orders.updateStatusAsSeller(currentUser(c), id, status, note));
});

// Categories
adminRoutes.get('/categories', async (c) => ok(c, await categories.listCategories()));
adminRoutes.post('/categories', async (c) =>
  created(c, await categories.createCategory(await body(c, categorySchema))),
);
adminRoutes.patch('/categories/:id', async (c) => {
  const { id } = params(c, idParamSchema);
  return ok(c, await categories.updateCategory(id, await body(c, categorySchema)));
});
adminRoutes.delete('/categories/:id', async (c) => {
  await categories.deleteCategory(params(c, idParamSchema).id);
  return ok(c, { deleted: true });
});

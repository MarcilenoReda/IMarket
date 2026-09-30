import { Prisma } from '@prisma/client';
import type { AdminUserDTO, SessionUser } from '../../shared/types.js';

// Explicit select lists guarantee passwordHash can never be serialised.
export const sessionUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  avatarUrl: true,
  phone: true,
  bio: true,
  createdAt: true,
  sellerProfile: { select: { id: true, storeName: true } },
} satisfies Prisma.UserSelect;

export const toSessionUser = (
  u: Prisma.UserGetPayload<{ select: typeof sessionUserSelect }>,
): SessionUser => ({ ...u, createdAt: u.createdAt.toISOString() });

export const adminUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  phone: true,
  avatarUrl: true,
  createdAt: true,
  lastLoginAt: true,
  sellerProfile: { select: { id: true, storeName: true, _count: { select: { products: true } } } },
  _count: { select: { orders: true } },
} satisfies Prisma.UserSelect;

export const toAdminUser = (
  u: Prisma.UserGetPayload<{ select: typeof adminUserSelect }>,
): AdminUserDTO => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  status: u.status,
  phone: u.phone,
  avatarUrl: u.avatarUrl,
  createdAt: u.createdAt.toISOString(),
  lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
  sellerProfile: u.sellerProfile
    ? {
        id: u.sellerProfile.id,
        storeName: u.sellerProfile.storeName,
        productCount: u.sellerProfile._count.products,
      }
    : null,
  orderCount: u._count.orders,
});

import { Prisma, type UserStatus } from '@prisma/client';
import type { AuthUser } from '../types.js';
import { Errors } from '../lib/errors.js';
import { pageMeta, skipTake } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { productCardInclude, toAdminProduct } from '../serializers/product.js';
import { adminUserSelect, toAdminUser } from '../serializers/user.js';

export async function listUsers(q: {
  page: number;
  pageSize: number;
  q?: string;
  role?: AuthUser['role'];
  status?: UserStatus;
}) {
  const where: Prisma.UserWhereInput = {
    ...(q.role && { role: q.role }),
    ...(q.status && { status: q.status }),
    ...(q.q && {
      OR: [
        { name: { contains: q.q, mode: 'insensitive' } },
        { email: { contains: q.q, mode: 'insensitive' } },
        { sellerProfile: { storeName: { contains: q.q, mode: 'insensitive' } } },
      ],
    }),
  };
  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: adminUserSelect,
      orderBy: { createdAt: 'desc' },
      ...skipTake(q.page, q.pageSize),
    }),
    prisma.user.count({ where }),
  ]);
  return { items: rows.map(toAdminUser), meta: pageMeta(q.page, q.pageSize, total) };
}

export async function getUser(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      ...adminUserSelect,
      bio: true,
      addresses: { select: { id: true, label: true, city: true, province: true } },
      _count: { select: { orders: true, reviews: true, favorites: true, sessions: true } },
    },
  });
  if (!user) throw Errors.notFound('User');
  return {
    ...toAdminUser(user),
    bio: user.bio,
    addresses: user.addresses,
    counts: user._count,
  };
}

export async function setUserStatus(admin: AuthUser, id: string, status: UserStatus) {
  if (admin.id === id)
    throw Errors.badRequest('You cannot change your own account status.', 'SELF_MODIFICATION');
  const user = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  if (!user) throw Errors.notFound('User');
  if (user.role === 'ADMIN')
    throw Errors.forbidden('Administrator accounts cannot be restricted here.');
  await prisma.$transaction([
    prisma.user.update({ where: { id }, data: { status } }),
    // Suspension signs the user out everywhere immediately.
    ...(status === 'SUSPENDED' ? [prisma.session.deleteMany({ where: { userId: id } })] : []),
  ]);
  return getUser(id);
}

/** Eligible = ACTIVE, role USER, no seller profile yet. */
export async function promoteToSeller(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: { name: true, role: true, status: true, sellerProfile: { select: { id: true } } },
  });
  if (!user) throw Errors.notFound('User');
  if (user.sellerProfile || user.role !== 'USER')
    throw Errors.conflict('This user is already a seller.', 'ALREADY_SELLER');
  if (user.status !== 'ACTIVE')
    throw Errors.conflict('Only active users can be promoted.', 'USER_NOT_ELIGIBLE');
  await prisma.$transaction([
    prisma.sellerProfile.create({
      data: { userId: id, storeName: `${user.name.split(' ')[0]}'s Store` },
    }),
    prisma.user.update({ where: { id }, data: { role: 'SELLER' } }),
  ]);
  return getUser(id);
}

export async function listAdminProducts(q: {
  page: number;
  pageSize: number;
  q?: string;
  status: 'all' | 'active' | 'inactive' | 'deleted';
}) {
  const where: Prisma.ProductWhereInput = {
    ...(q.status === 'active' && { isActive: true, deletedAt: null }),
    ...(q.status === 'inactive' && { isActive: false, deletedAt: null }),
    ...(q.status === 'deleted' && { deletedAt: { not: null } }),
    ...(q.q && {
      OR: [
        { title: { contains: q.q, mode: 'insensitive' } },
        { seller: { storeName: { contains: q.q, mode: 'insensitive' } } },
      ],
    }),
  };
  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: productCardInclude,
      orderBy: { createdAt: 'desc' },
      ...skipTake(q.page, q.pageSize),
    }),
    prisma.product.count({ where }),
  ]);
  return { items: rows.map(toAdminProduct), meta: pageMeta(q.page, q.pageSize, total) };
}

/** Moderation: admins can hide/unhide a listing without deleting it. */
export async function moderateProduct(id: string, isActive: boolean) {
  const product = await prisma.product.findFirst({ where: { id, deletedAt: null } });
  if (!product) throw Errors.notFound('Product');
  const p = await prisma.product.update({
    where: { id },
    data: { isActive },
    include: productCardInclude,
  });
  return toAdminProduct(p);
}

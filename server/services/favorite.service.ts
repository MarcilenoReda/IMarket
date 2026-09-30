import { Prisma } from '@prisma/client';
import { Errors } from '../lib/errors.js';
import { pageMeta, skipTake } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { productCardInclude, toProductCard } from '../serializers/product.js';

export async function listFavorites(userId: string, page: number, pageSize: number) {
  const where = { userId, product: { deletedAt: null } };
  const [rows, total] = await Promise.all([
    prisma.favorite.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { product: { include: productCardInclude } },
      ...skipTake(page, pageSize),
    }),
    prisma.favorite.count({ where }),
  ]);
  return {
    items: rows.map((f) => toProductCard(f.product)),
    meta: pageMeta(page, pageSize, total),
  };
}

export async function favoriteIds(userId: string) {
  const rows = await prisma.favorite.findMany({ where: { userId }, select: { productId: true } });
  return rows.map((r) => r.productId);
}

export async function addFavorite(userId: string, productId: string) {
  const product = await prisma.product.findFirst({
    where: { id: productId, deletedAt: null },
    select: { id: true },
  });
  if (!product) throw Errors.notFound('Product');
  try {
    await prisma.favorite.create({ data: { userId, productId } });
  } catch (err) {
    // Unique(userId, productId) — duplicate favourites are rejected by PostgreSQL.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw Errors.conflict('Already in your favorites.', 'ALREADY_FAVORITED');
    }
    throw err;
  }
}

export async function removeFavorite(userId: string, productId: string) {
  const { count } = await prisma.favorite.deleteMany({ where: { userId, productId } });
  if (count === 0) throw Errors.notFound('Favorite');
}

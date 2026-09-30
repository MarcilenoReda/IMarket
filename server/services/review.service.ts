import type { CreateReviewInput } from '../../shared/schemas/commerce.js';
import type { ReviewDTO } from '../../shared/types.js';
import { Errors } from '../lib/errors.js';
import { pageMeta, skipTake } from '../lib/http.js';
import { prisma, type Tx } from '../lib/prisma.js';

/** Recompute and store the product's rating aggregate from Review rows. */
export async function refreshProductRating(tx: Tx, productId: string) {
  const agg = await tx.review.aggregate({
    where: { productId },
    _avg: { rating: true },
    _count: { _all: true },
  });
  await tx.product.update({
    where: { id: productId },
    data: {
      ratingAvg: Math.round((agg._avg.rating ?? 0) * 100) / 100,
      ratingCount: agg._count._all,
    },
  });
}

/**
 * Only the buyer of a DELIVERED order item may review it, once.
 * The unique index on Review.orderItemId enforces "once" at the DB level.
 */
export async function createReview(userId: string, input: CreateReviewInput & { rating: number }) {
  const item = await prisma.orderItem.findUnique({
    where: { id: input.orderItemId },
    include: {
      order: { select: { buyerId: true, status: true } },
      review: { select: { id: true } },
    },
  });
  if (!item || item.order.buyerId !== userId) {
    throw Errors.forbidden('You can only review products you purchased.', 'NOT_PURCHASED');
  }
  if (item.order.status !== 'DELIVERED') {
    throw Errors.conflict('You can review this item once it has been delivered.', 'NOT_DELIVERED');
  }
  if (item.review)
    throw Errors.conflict('You have already reviewed this purchase.', 'ALREADY_REVIEWED');

  return prisma.$transaction(async (tx) => {
    const review = await tx.review.create({
      data: {
        userId,
        productId: item.productId,
        orderItemId: item.id,
        rating: input.rating,
        comment: input.comment ?? null,
      },
    });
    await refreshProductRating(tx, item.productId);
    return review;
  });
}

export async function listProductReviews(productId: string, page: number, pageSize: number) {
  const where = { productId };
  const [rows, total, dist] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      ...skipTake(page, pageSize),
    }),
    prisma.review.count({ where }),
    prisma.review.groupBy({ by: ['rating'], where, _count: { _all: true } }),
  ]);
  const items: ReviewDTO[] = rows.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
    user: r.user,
  }));
  const distribution = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count: dist.find((d) => d.rating === rating)?._count._all ?? 0,
  }));
  return { items, meta: pageMeta(page, pageSize, total), distribution };
}

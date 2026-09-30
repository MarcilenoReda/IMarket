import type { BecomeSellerInput } from '../../shared/schemas/user.js';
import type { RatingDTO, SellerProfileDTO, SellerSummaryDTO } from '../../shared/types.js';
import { Errors } from '../lib/errors.js';
import { toNumber } from '../lib/money.js';
import { prisma } from '../lib/prisma.js';

/** Seller rating is always computed from Review rows — never stored by hand. */
export async function sellerRating(sellerId: string): Promise<RatingDTO> {
  const agg = await prisma.review.aggregate({
    where: { product: { sellerId } },
    _avg: { rating: true },
    _count: { _all: true },
  });
  return {
    average: Math.round(toNumber(agg._avg.rating ?? 0) * 10) / 10,
    count: agg._count._all,
  };
}

export async function sellerSummary(sellerId: string): Promise<SellerSummaryDTO> {
  const seller = await prisma.sellerProfile.findUnique({
    where: { id: sellerId },
    include: { user: { select: { avatarUrl: true } } },
  });
  if (!seller) throw Errors.notFound('Seller');
  return {
    id: seller.id,
    storeName: seller.storeName,
    location: seller.location,
    avatarUrl: seller.user.avatarUrl,
    rating: await sellerRating(seller.id),
    joinedAt: seller.createdAt.toISOString(),
  };
}

export async function getSellerProfile(sellerId: string): Promise<SellerProfileDTO> {
  const seller = await prisma.sellerProfile.findFirst({
    where: { id: sellerId, user: { status: { not: 'SUSPENDED' } } },
    include: {
      user: { select: { avatarUrl: true, name: true } },
      _count: { select: { products: { where: { isActive: true, deletedAt: null } } } },
    },
  });
  if (!seller) throw Errors.notFound('Seller');
  return {
    id: seller.id,
    storeName: seller.storeName,
    location: seller.location,
    bio: seller.bio,
    avatarUrl: seller.user.avatarUrl,
    userName: seller.user.name,
    rating: await sellerRating(seller.id),
    joinedAt: seller.createdAt.toISOString(),
    productCount: seller._count.products,
  };
}

export async function becomeSeller(userId: string, input: BecomeSellerInput) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, status: true, sellerProfile: { select: { id: true } } },
  });
  if (!user) throw Errors.unauthorized();
  if (user.sellerProfile)
    throw Errors.conflict('You already have a seller account.', 'ALREADY_SELLER');
  if (user.status !== 'ACTIVE')
    throw Errors.forbidden('Restricted accounts cannot become sellers.');

  return prisma.$transaction(async (tx) => {
    const profile = await tx.sellerProfile.create({
      data: {
        userId,
        storeName: input.storeName,
        bio: input.bio ?? null,
        location: input.location ?? null,
      },
    });
    // Admins keep their ADMIN role; everyone else becomes SELLER.
    if (user.role === 'USER')
      await tx.user.update({ where: { id: userId }, data: { role: 'SELLER' } });
    return profile;
  });
}

export async function updateSellerProfile(sellerId: string, input: BecomeSellerInput) {
  return prisma.sellerProfile.update({
    where: { id: sellerId },
    data: { storeName: input.storeName, bio: input.bio ?? null, location: input.location ?? null },
  });
}

export async function listSellerReviews(sellerId: string, page: number, pageSize: number) {
  const where = { product: { sellerId } };
  const [rows, total] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        user: { select: { id: true, name: true, avatarUrl: true } },
        product: { select: { id: true, title: true } },
      },
    }),
    prisma.review.count({ where }),
  ]);
  return {
    total,
    items: rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
      user: r.user,
      product: r.product,
    })),
  };
}

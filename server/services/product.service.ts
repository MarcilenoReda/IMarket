import { Prisma } from '@prisma/client';
import { LIMITS } from '../../shared/constants.js';
import type {
  CreateProductInput,
  ProductQuery,
  SellerProductQuery,
  UpdateProductInput,
} from '../../shared/schemas/product.js';
import type { AuthUser } from '../types.js';
import { AppError, Errors } from '../lib/errors.js';
import { pageMeta, skipTake } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import {
  productCardInclude,
  productFullInclude,
  toProductCard,
  toProductDetail,
  toSellerProduct,
} from '../serializers/product.js';
import { removeStoredImages } from './storage/index.js';
import { sellerSummary } from './seller.service.js';

/** Products any visitor may see. */
export const publicProductWhere: Prisma.ProductWhereInput = {
  isActive: true,
  deletedAt: null,
  seller: { user: { status: { not: 'SUSPENDED' } } },
};

function searchWhere(q: string): Prisma.ProductWhereInput {
  const term = q.trim();
  // ILIKE '%term%' — accelerated by the pg_trgm GIN indexes on title/description.
  return {
    OR: [
      { title: { contains: term, mode: 'insensitive' } },
      { description: { contains: term, mode: 'insensitive' } },
      { tags: { has: term.toLowerCase() } },
      { category: { name: { contains: term, mode: 'insensitive' } } },
      { seller: { storeName: { contains: term, mode: 'insensitive' } } },
    ],
  };
}

const sortMap: Record<ProductQuery['sort'], Prisma.ProductOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }],
  price_asc: [{ price: 'asc' }, { createdAt: 'desc' }],
  price_desc: [{ price: 'desc' }, { createdAt: 'desc' }],
  rating: [{ ratingAvg: 'desc' }, { ratingCount: 'desc' }],
  popular: [{ soldCount: 'desc' }, { ratingCount: 'desc' }],
};

export async function listProducts(query: ProductQuery) {
  const and: Prisma.ProductWhereInput[] = [publicProductWhere];
  if (query.q) and.push(searchWhere(query.q));
  if (query.category) and.push({ category: { slug: query.category } });
  if (query.seller) and.push({ sellerId: query.seller });
  if (query.condition?.length) and.push({ condition: { in: query.condition } });
  if (query.minPrice !== undefined) and.push({ price: { gte: query.minPrice } });
  if (query.maxPrice !== undefined) and.push({ price: { lte: query.maxPrice } });
  if (query.minRating !== undefined && query.minRating > 0)
    and.push({ ratingAvg: { gte: query.minRating } });
  if (query.inStock === true) and.push({ quantity: { gt: 0 } });
  if (query.inStock === false) and.push({ quantity: 0 });
  if (query.exclude) and.push({ id: { not: query.exclude } });

  const where: Prisma.ProductWhereInput = { AND: and };
  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: productCardInclude,
      orderBy: [...sortMap[query.sort], { id: 'asc' }],
      ...skipTake(query.page, query.pageSize),
    }),
    prisma.product.count({ where }),
  ]);
  return { items: rows.map(toProductCard), meta: pageMeta(query.page, query.pageSize, total) };
}

export async function getProductDetail(id: string, viewer: AuthUser | null) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      ...productFullInclude,
      seller: {
        select: { id: true, storeName: true, userId: true, user: { select: { status: true } } },
      },
    },
  });
  if (!product) throw Errors.notFound('Product');
  if (product.deletedAt) {
    throw new AppError(410, 'PRODUCT_REMOVED', 'This listing has been removed by the seller.');
  }
  const isOwner = viewer?.sellerProfileId === product.sellerId;
  const isAdmin = viewer?.role === 'ADMIN';
  const hiddenFromPublic = !product.isActive || product.seller.user.status === 'SUSPENDED';
  if (hiddenFromPublic && !isOwner && !isAdmin) {
    throw new AppError(404, 'PRODUCT_UNAVAILABLE', 'This listing is not currently available.');
  }

  const [seller, favorite] = await Promise.all([
    sellerSummary(product.sellerId),
    viewer
      ? prisma.favorite.findUnique({
          where: { userId_productId: { userId: viewer.id, productId: id } },
          select: { id: true },
        })
      : null,
  ]);
  const { seller: s, ...rest } = product;
  return toProductDetail(
    { ...rest, seller: { id: s.id, storeName: s.storeName } },
    seller,
    s.userId,
    Boolean(favorite),
  );
}

export async function getRelatedProducts(id: string, limit = 8) {
  const product = await prisma.product.findUnique({
    where: { id },
    select: { categoryId: true, sellerId: true, tags: true },
  });
  if (!product) throw Errors.notFound('Product');
  const rows = await prisma.product.findMany({
    where: {
      AND: [
        publicProductWhere,
        { id: { not: id } },
        {
          OR: [
            { categoryId: product.categoryId },
            ...(product.tags.length ? [{ tags: { hasSome: product.tags } }] : []),
          ],
        },
      ],
    },
    include: productCardInclude,
    orderBy: [{ ratingAvg: 'desc' }, { createdAt: 'desc' }],
    take: limit,
  });
  return rows.map(toProductCard);
}

async function assertCategory(categoryId: string) {
  const exists = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { id: true },
  });
  if (!exists) throw Errors.validation({ categoryId: ['Select a valid category.'] });
}

function imageCreateData(images: NonNullable<CreateProductInput['images']>, title: string) {
  return images.map((img, position) => ({
    url: img.url,
    storageKey: img.storageKey ?? null,
    provider: img.provider ?? 'external',
    alt: img.alt || title,
    position,
  }));
}

export async function createProduct(
  sellerId: string,
  input: CreateProductInput & { price: number; quantity: number },
) {
  await assertCategory(input.categoryId);
  const product = await prisma.product.create({
    data: {
      sellerId,
      categoryId: input.categoryId,
      title: input.title,
      description: input.description,
      price: input.price,
      quantity: input.quantity,
      condition: input.condition,
      tags: input.tags ?? [],
      location: input.location ?? null,
      isActive: input.isActive ?? true,
      images: { create: imageCreateData(input.images, input.title) },
    },
    include: productFullInclude,
  });
  return toSellerProduct(product);
}

/**
 * Loads a product and enforces ownership on the server. Changing the id in
 * the URL can never grant access to another seller's listing.
 */
export async function getOwnedProduct(user: AuthUser, id: string) {
  const product = await prisma.product.findUnique({ where: { id }, include: productFullInclude });
  if (!product || product.deletedAt) throw Errors.notFound('Product');
  const isAdmin = user.role === 'ADMIN';
  if (product.sellerId !== user.sellerProfileId && !isAdmin) {
    throw Errors.forbidden('You can only manage your own listings.', 'NOT_PRODUCT_OWNER');
  }
  return product;
}

export async function updateProduct(
  user: AuthUser,
  id: string,
  input: UpdateProductInput & { price?: number; quantity?: number },
) {
  const existing = await getOwnedProduct(user, id);
  if (input.categoryId) await assertCategory(input.categoryId);
  const { images, ...fields } = input;
  const title = fields.title ?? existing.title;

  const updated = await prisma.$transaction(async (tx) => {
    if (images) {
      // Replace the ordered image set; array order defines position (0 = primary).
      await tx.productImage.deleteMany({ where: { productId: id } });
      await tx.productImage.createMany({
        data: imageCreateData(images, title).map((i) => ({ ...i, productId: id })),
      });
    }
    return tx.product.update({
      where: { id },
      data: {
        ...(fields.title !== undefined && { title: fields.title }),
        ...(fields.description !== undefined && { description: fields.description }),
        ...(fields.price !== undefined && { price: fields.price }),
        ...(fields.quantity !== undefined && { quantity: fields.quantity }),
        ...(fields.condition !== undefined && { condition: fields.condition }),
        ...(fields.categoryId !== undefined && { categoryId: fields.categoryId }),
        ...(fields.tags !== undefined && { tags: fields.tags }),
        ...(fields.location !== undefined && { location: fields.location ?? null }),
        ...(fields.isActive !== undefined && { isActive: fields.isActive }),
      },
      include: productFullInclude,
    });
  });

  if (images) {
    const kept = new Set(images.map((i) => i.url));
    await removeStoredImages(existing.images.filter((i) => !kept.has(i.url)));
  }
  return toSellerProduct(updated);
}

export async function updateInventory(user: AuthUser, id: string, quantity: number) {
  await getOwnedProduct(user, id);
  const p = await prisma.product.update({
    where: { id },
    data: { quantity },
    include: productFullInclude,
  });
  return toSellerProduct(p);
}

export async function setActive(user: AuthUser, id: string, isActive: boolean) {
  await getOwnedProduct(user, id);
  const p = await prisma.product.update({
    where: { id },
    data: { isActive },
    include: productFullInclude,
  });
  return toSellerProduct(p);
}

/**
 * Soft delete: order history keeps referencing the product. The listing is
 * removed from carts and favourites in the same transaction.
 */
export async function deleteProduct(user: AuthUser, id: string) {
  await getOwnedProduct(user, id);
  await prisma.$transaction([
    prisma.cartItem.deleteMany({ where: { productId: id } }),
    prisma.favorite.deleteMany({ where: { productId: id } }),
    prisma.product.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } }),
  ]);
}

export async function listSellerProducts(sellerId: string, query: SellerProductQuery) {
  const and: Prisma.ProductWhereInput[] = [{ sellerId, deletedAt: null }];
  if (query.q)
    and.push({
      OR: [
        { title: { contains: query.q, mode: 'insensitive' } },
        { tags: { has: query.q.toLowerCase() } },
      ],
    });
  switch (query.status) {
    case 'active':
      and.push({ isActive: true });
      break;
    case 'inactive':
      and.push({ isActive: false });
      break;
    case 'low_stock':
      and.push({ quantity: { gt: 0, lte: LIMITS.lowStockThreshold } });
      break;
    case 'out_of_stock':
      and.push({ quantity: 0 });
      break;
  }
  const orderBy: Record<SellerProductQuery['sort'], Prisma.ProductOrderByWithRelationInput> = {
    newest: { createdAt: 'desc' },
    oldest: { createdAt: 'asc' },
    price_asc: { price: 'asc' },
    price_desc: { price: 'desc' },
    stock_asc: { quantity: 'asc' },
    stock_desc: { quantity: 'desc' },
    title: { title: 'asc' },
  };
  const where = { AND: and };
  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: productFullInclude,
      orderBy: [orderBy[query.sort], { id: 'asc' }],
      ...skipTake(query.page, query.pageSize),
    }),
    prisma.product.count({ where }),
  ]);
  return { items: rows.map(toSellerProduct), meta: pageMeta(query.page, query.pageSize, total) };
}

/** Home page sections, each a single indexed query. */
export async function getHomeFeed(userId?: string) {
  // Personalise recommendations from the categories a signed-in user has favourited or bought.
  let preferredCategoryIds: string[] = [];
  if (userId) {
    const [favs, bought] = await Promise.all([
      prisma.favorite.findMany({
        where: { userId },
        select: { product: { select: { categoryId: true } } },
        take: 50,
      }),
      prisma.orderItem.findMany({
        where: { order: { buyerId: userId } },
        select: { product: { select: { categoryId: true } } },
        take: 50,
      }),
    ]);
    preferredCategoryIds = Array.from(
      new Set([...favs, ...bought].map((r) => r.product.categoryId)),
    );
  }
  const [featured, recent, recommended] = await Promise.all([
    prisma.product.findMany({
      where: { ...publicProductWhere, quantity: { gt: 0 }, ratingCount: { gt: 0 } },
      include: productCardInclude,
      orderBy: [{ ratingAvg: 'desc' }, { ratingCount: 'desc' }],
      take: 4,
    }),
    prisma.product.findMany({
      where: publicProductWhere,
      include: productCardInclude,
      orderBy: { createdAt: 'desc' },
      take: 8,
    }),
    prisma.product.findMany({
      where: {
        ...publicProductWhere,
        quantity: { gt: 0 },
        ...(preferredCategoryIds.length && { categoryId: { in: preferredCategoryIds } }),
        ...(userId && { favorites: { none: { userId } }, seller: { userId: { not: userId } } }),
      },
      include: productCardInclude,
      orderBy: [{ soldCount: 'desc' }, { createdAt: 'desc' }],
      take: 8,
    }),
  ]);
  return {
    featured: featured.map(toProductCard),
    recent: recent.map(toProductCard),
    recommended: recommended.map(toProductCard),
    personalised: preferredCategoryIds.length > 0,
  };
}

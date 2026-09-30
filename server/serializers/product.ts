import { Prisma } from '@prisma/client';
import type {
  AdminProductDTO,
  CategoryDTO,
  ProductCardDTO,
  ProductDetailDTO,
  ProductImageDTO,
  SellerProductDTO,
} from '../../shared/types.js';
import { toNumber } from '../lib/money.js';

export const productCardInclude = {
  images: { orderBy: { position: 'asc' }, take: 1 },
  category: { select: { id: true, name: true, slug: true } },
  seller: { select: { id: true, storeName: true } },
} satisfies Prisma.ProductInclude;

export const productFullInclude = {
  images: { orderBy: { position: 'asc' } },
  category: { select: { id: true, name: true, slug: true } },
  seller: { select: { id: true, storeName: true } },
} satisfies Prisma.ProductInclude;

type CardProduct = Prisma.ProductGetPayload<{ include: typeof productCardInclude }>;
type FullProduct = Prisma.ProductGetPayload<{ include: typeof productFullInclude }>;
type ImageRow = Prisma.ProductImageGetPayload<object>;

export const toImageDTO = (img: ImageRow): ProductImageDTO => ({
  id: img.id,
  url: img.url,
  alt: img.alt,
  position: img.position,
  provider: img.provider,
  storageKey: img.storageKey,
});

export function toProductCard(p: CardProduct | FullProduct): ProductCardDTO {
  const first = p.images[0];
  return {
    id: p.id,
    title: p.title,
    price: toNumber(p.price),
    condition: p.condition,
    quantity: p.quantity,
    isActive: p.isActive && !p.deletedAt,
    location: p.location,
    image: first ? toImageDTO(first) : null,
    category: p.category,
    seller: p.seller,
    rating: { average: toNumber(p.ratingAvg), count: p.ratingCount },
    soldCount: p.soldCount,
    createdAt: p.createdAt.toISOString(),
  };
}

export function toSellerProduct(p: FullProduct): SellerProductDTO {
  return {
    ...toProductCard(p),
    description: p.description,
    tags: p.tags,
    images: p.images.map(toImageDTO),
    categoryId: p.categoryId,
    updatedAt: p.updatedAt.toISOString(),
  };
}

export function toAdminProduct(p: CardProduct): AdminProductDTO {
  return { ...toProductCard(p), deletedAt: p.deletedAt?.toISOString() ?? null };
}

export function toProductDetail(
  p: FullProduct,
  seller: ProductDetailDTO['seller'],
  sellerUserId: string,
  isFavorited: boolean,
): ProductDetailDTO {
  const card = toProductCard(p);
  return {
    ...card,
    seller,
    sellerUserId,
    description: p.description,
    tags: p.tags,
    images: p.images.map(toImageDTO),
    isFavorited,
    isAvailable: card.isActive && p.quantity > 0,
    updatedAt: p.updatedAt.toISOString(),
  };
}

export const toCategoryDTO = (
  c: Prisma.CategoryGetPayload<object> & { _count?: { products: number } },
): CategoryDTO => ({
  id: c.id,
  name: c.name,
  slug: c.slug,
  description: c.description,
  icon: c.icon,
  sortOrder: c.sortOrder,
  ...(c._count ? { productCount: c._count.products } : {}),
});

import { Prisma } from '@prisma/client';
import { LIMITS, shippingFeeFor } from '../../shared/constants.js';
import type { CartDTO, CartItemDTO, CartSellerGroupDTO } from '../../shared/types.js';
import { Errors } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { productCardInclude, toProductCard } from '../serializers/product.js';

const cartInclude = {
  items: {
    orderBy: { createdAt: 'asc' },
    include: {
      product: {
        include: {
          ...productCardInclude,
          seller: { select: { id: true, storeName: true, user: { select: { status: true } } } },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

type CartWithItems = Prisma.CartGetPayload<{ include: typeof cartInclude }>;

export async function getOrCreateCart(userId: string) {
  return prisma.cart.upsert({
    where: { userId },
    update: {},
    create: { userId },
    include: cartInclude,
  });
}

/**
 * Builds the cart view and flags items whose availability changed since they
 * were added (deactivated, deleted, sold out or reduced stock).
 */
function toCartDTO(cart: CartWithItems): CartDTO {
  const items: CartItemDTO[] = cart.items.map((item) => {
    const p = item.product;
    const sellerOk = p.seller.user.status !== 'SUSPENDED';
    const listed = p.isActive && !p.deletedAt && sellerOk;
    let issue: CartItemDTO['issue'] = null;
    if (!listed) issue = 'UNAVAILABLE';
    else if (p.quantity === 0) issue = 'OUT_OF_STOCK';
    else if (p.quantity < item.quantity) issue = 'INSUFFICIENT_STOCK';
    const card = toProductCard({
      ...p,
      seller: { id: p.seller.id, storeName: p.seller.storeName },
    });
    return {
      id: item.id,
      quantity: item.quantity,
      product: card,
      availableQuantity: listed ? p.quantity : 0,
      issue,
      lineTotal: Math.round(card.price * item.quantity * 100) / 100,
    };
  });

  const groupsMap = new Map<string, CartSellerGroupDTO>();
  for (const item of items) {
    const key = item.product.seller.id;
    const group = groupsMap.get(key) ?? {
      seller: item.product.seller,
      items: [],
      subtotal: 0,
      shippingFee: 0,
    };
    group.items.push(item);
    if (!item.issue) group.subtotal = Math.round((group.subtotal + item.lineTotal) * 100) / 100;
    groupsMap.set(key, group);
  }
  const groups = Array.from(groupsMap.values()).map((g) => ({
    ...g,
    shippingFee: g.subtotal > 0 ? shippingFeeFor(g.subtotal) : 0,
  }));
  const subtotal = groups.reduce((s, g) => s + g.subtotal, 0);
  const shippingTotal = groups.reduce((s, g) => s + g.shippingFee, 0);
  return {
    id: cart.id,
    items,
    groups,
    itemCount: items.reduce((n, i) => n + i.quantity, 0),
    subtotal: Math.round(subtotal * 100) / 100,
    shippingTotal,
    total: Math.round((subtotal + shippingTotal) * 100) / 100,
    hasIssues: items.some((i) => i.issue !== null),
  };
}

export async function getCart(userId: string) {
  return toCartDTO(await getOrCreateCart(userId));
}

async function loadPurchasableProduct(productId: string, userId: string) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      quantity: true,
      isActive: true,
      deletedAt: true,
      seller: { select: { userId: true, user: { select: { status: true } } } },
    },
  });
  if (!product || product.deletedAt) throw Errors.notFound('Product');
  if (!product.isActive || product.seller.user.status === 'SUSPENDED') {
    throw Errors.conflict('This product is no longer available.', 'PRODUCT_UNAVAILABLE');
  }
  if (product.seller.userId === userId) {
    throw Errors.badRequest('You cannot buy your own listing.', 'OWN_PRODUCT');
  }
  if (product.quantity === 0)
    throw Errors.conflict('This product is out of stock.', 'OUT_OF_STOCK');
  return product;
}

export async function addItem(userId: string, productId: string, quantity: number) {
  const product = await loadPurchasableProduct(productId, userId);
  const cart = await prisma.cart.upsert({ where: { userId }, update: {}, create: { userId } });
  const existing = await prisma.cartItem.findUnique({
    where: { cartId_productId: { cartId: cart.id, productId } },
  });
  const desired = (existing?.quantity ?? 0) + quantity;
  if (desired > product.quantity) {
    throw Errors.conflict(
      product.quantity === (existing?.quantity ?? 0)
        ? `You already have all ${product.quantity} available in your cart.`
        : `Only ${product.quantity} available.`,
      'INSUFFICIENT_STOCK',
    );
  }
  if (desired > LIMITS.maxCartQuantityPerItem) {
    throw Errors.badRequest(`You can add up to ${LIMITS.maxCartQuantityPerItem} of an item.`);
  }
  // Composite unique (cartId, productId) makes this idempotent under double clicks.
  await prisma.cartItem.upsert({
    where: { cartId_productId: { cartId: cart.id, productId } },
    update: { quantity: desired },
    create: { cartId: cart.id, productId, quantity },
  });
  return getCart(userId);
}

async function ownedItem(userId: string, itemId: string) {
  const item = await prisma.cartItem.findFirst({ where: { id: itemId, cart: { userId } } });
  if (!item) throw Errors.notFound('Cart item');
  return item;
}

export async function updateItem(userId: string, itemId: string, quantity: number) {
  const item = await ownedItem(userId, itemId);
  const product = await loadPurchasableProduct(item.productId, userId);
  if (quantity > product.quantity) {
    throw Errors.conflict(`Only ${product.quantity} available.`, 'INSUFFICIENT_STOCK');
  }
  await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
  return getCart(userId);
}

export async function removeItem(userId: string, itemId: string) {
  const item = await ownedItem(userId, itemId);
  await prisma.cartItem.delete({ where: { id: item.id } });
  return getCart(userId);
}

export async function clearCart(userId: string) {
  await prisma.cartItem.deleteMany({ where: { cart: { userId } } });
  return getCart(userId);
}

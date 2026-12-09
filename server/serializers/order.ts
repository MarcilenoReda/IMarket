import { Prisma } from '@prisma/client';
import type { OrderDetailDTO, OrderSummaryDTO } from '../../shared/types.js';
import { BUYER_CANCELLABLE, SELLER_STATUS_TRANSITIONS } from '../../shared/constants.js';
import { toNumber } from '../lib/money.js';

export const orderSummaryInclude = {
  seller: { select: { id: true, storeName: true } },
  buyer: { select: { id: true, name: true, email: true } },
  items: { select: { quantity: true, productImage: true } },
} satisfies Prisma.OrderInclude;

export const orderDetailInclude = {
  seller: { select: { id: true, storeName: true } },
  buyer: { select: { id: true, name: true, email: true } },
  items: { include: { review: { select: { id: true, rating: true } } } },
  events: { orderBy: { createdAt: 'asc' } },
  payment: { select: { id: true, method: true, status: true, provider: true, providerRef: true } },
} satisfies Prisma.OrderInclude;

type SummaryOrder = Prisma.OrderGetPayload<{ include: typeof orderSummaryInclude }>;
type DetailOrder = Prisma.OrderGetPayload<{ include: typeof orderDetailInclude }>;

export function toOrderSummary(o: SummaryOrder | DetailOrder): OrderSummaryDTO {
  const items: ReadonlyArray<{ quantity: number; productImage: string | null }> = o.items;
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    total: toNumber(o.total),
    itemCount: items.reduce((n, i) => n + i.quantity, 0),
    createdAt: o.createdAt.toISOString(),
    seller: o.seller,
    buyer: o.buyer,
    previewImages: items
      .map((i) => i.productImage)
      .filter((u): u is string => Boolean(u))
      .slice(0, 3),
  };
}

export function toOrderDetail(
  o: DetailOrder,
  viewer: 'buyer' | 'seller' | 'admin',
): OrderDetailDTO {
  return {
    ...toOrderSummary(o),
    subtotal: toNumber(o.subtotal),
    shippingFee: toNumber(o.shippingFee),
    note: o.note,
    items: o.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      productTitle: i.productTitle,
      productImage: i.productImage,
      unitPrice: toNumber(i.unitPrice),
      quantity: i.quantity,
      lineTotal: toNumber(i.lineTotal),
      review: i.review,
    })),
    events: o.events.map((e) => ({
      id: e.id,
      status: e.status,
      note: e.note,
      createdAt: e.createdAt.toISOString(),
    })),
    shippingAddress: {
      fullName: o.shipFullName,
      phone: o.shipPhone,
      line1: o.shipLine1,
      line2: o.shipLine2,
      city: o.shipCity,
      province: o.shipProvince,
      postalCode: o.shipPostalCode,
      country: o.shipCountry,
    },
    payment: o.payment,
    canCancel: viewer === 'buyer' && BUYER_CANCELLABLE.includes(o.status),
    allowedTransitions: viewer === 'buyer' ? [] : SELLER_STATUS_TRANSITIONS[o.status],
  };
}

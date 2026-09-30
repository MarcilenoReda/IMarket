import { Prisma, type OrderStatus } from '@prisma/client';
import { BUYER_CANCELLABLE, SELLER_STATUS_TRANSITIONS } from '../../shared/constants.js';
import type { OrderQuery } from '../../shared/schemas/commerce.js';
import type { AuthUser } from '../types.js';
import { Errors } from '../lib/errors.js';
import { pageMeta, skipTake } from '../lib/http.js';
import { prisma, type Tx } from '../lib/prisma.js';
import {
  orderDetailInclude,
  orderSummaryInclude,
  toOrderDetail,
  toOrderSummary,
} from '../serializers/order.js';
import { releaseStock } from './inventory.service.js';

function orderFilters(query: OrderQuery): Prisma.OrderWhereInput {
  return {
    ...(query.status && { status: query.status }),
    ...(query.q && {
      OR: [
        { orderNumber: { contains: query.q, mode: 'insensitive' } },
        { items: { some: { productTitle: { contains: query.q, mode: 'insensitive' } } } },
        { buyer: { name: { contains: query.q, mode: 'insensitive' } } },
      ],
    }),
  };
}

async function listOrders(where: Prisma.OrderWhereInput, query: OrderQuery) {
  const [rows, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: orderSummaryInclude,
      orderBy: { createdAt: 'desc' },
      ...skipTake(query.page, query.pageSize),
    }),
    prisma.order.count({ where }),
  ]);
  return { items: rows.map(toOrderSummary), meta: pageMeta(query.page, query.pageSize, total) };
}

export const listBuyerOrders = (buyerId: string, query: OrderQuery) =>
  listOrders({ buyerId, ...orderFilters(query) }, query);

export const listSellerOrders = (sellerId: string, query: OrderQuery) =>
  listOrders({ sellerId, ...orderFilters(query) }, query);

export const listAllOrders = (query: OrderQuery) => listOrders(orderFilters(query), query);

/** Returns the order only if the viewer is its buyer, its seller, or an admin. */
export async function getOrderFor(user: AuthUser, id: string) {
  const order = await prisma.order.findUnique({ where: { id }, include: orderDetailInclude });
  if (!order) throw Errors.notFound('Order');
  if (order.buyerId === user.id) return toOrderDetail(order, 'buyer');
  if (user.sellerProfileId && order.sellerId === user.sellerProfileId)
    return toOrderDetail(order, 'seller');
  if (user.role === 'ADMIN') return toOrderDetail(order, 'admin');
  // 404 rather than 403 so order ids cannot be probed.
  throw Errors.notFound('Order');
}

/**
 * Conditional status change: the UPDATE only succeeds if the status is still
 * what we validated against, which prevents lost updates between actors.
 */
async function transition(
  tx: Tx,
  orderId: string,
  from: OrderStatus,
  to: OrderStatus,
  changedById: string,
  note: string | null,
) {
  const { count } = await tx.order.updateMany({
    where: { id: orderId, status: from },
    data: { status: to },
  });
  if (count === 0)
    throw Errors.conflict(
      'This order was updated by someone else. Refresh and try again.',
      'ORDER_CHANGED',
    );
  await tx.orderStatusEvent.create({ data: { orderId, status: to, note, changedById } });
  if (to === 'CANCELLED') {
    const items = await tx.orderItem.findMany({
      where: { orderId },
      select: { productId: true, quantity: true },
    });
    await releaseStock(tx, items);
    await markRefundIfFullyCancelled(tx, orderId);
  }
}

/** When every order paid by a (simulated) card payment is cancelled, mark it refunded. */
async function markRefundIfFullyCancelled(tx: Tx, orderId: string) {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      payment: { select: { id: true, status: true, orders: { select: { status: true } } } },
    },
  });
  const payment = order?.payment;
  if (!payment) return;
  const allCancelled = payment.orders.every((o) => o.status === 'CANCELLED');
  if (allCancelled && payment.status === 'SUCCEEDED') {
    await tx.payment.update({ where: { id: payment.id }, data: { status: 'REFUNDED' } });
  } else if (allCancelled && payment.status === 'PENDING') {
    await tx.payment.update({
      where: { id: payment.id },
      data: { status: 'FAILED', failureReason: 'Order cancelled before payment.' },
    });
  }
}

export async function cancelByBuyer(user: AuthUser, orderId: string) {
  const order = await prisma.order.findFirst({ where: { id: orderId, buyerId: user.id } });
  if (!order) throw Errors.notFound('Order');
  if (!BUYER_CANCELLABLE.includes(order.status)) {
    throw Errors.conflict('This order can no longer be cancelled.', 'ORDER_NOT_CANCELLABLE');
  }
  await prisma.$transaction((tx) =>
    transition(tx, orderId, order.status, 'CANCELLED', user.id, 'Cancelled by buyer.'),
  );
  return getOrderFor(user, orderId);
}

export async function updateStatusAsSeller(
  user: AuthUser,
  orderId: string,
  to: OrderStatus,
  note: string | undefined,
) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  const isAdmin = user.role === 'ADMIN';
  // Sellers can only touch orders that belong to their store.
  if (!order || (!isAdmin && order.sellerId !== user.sellerProfileId))
    throw Errors.notFound('Order');
  if (!SELLER_STATUS_TRANSITIONS[order.status].includes(to)) {
    throw Errors.conflict(
      `An order that is ${order.status.toLowerCase()} cannot be marked ${to.toLowerCase()}.`,
      'INVALID_STATUS_TRANSITION',
    );
  }
  await prisma.$transaction(async (tx) => {
    await transition(tx, orderId, order.status, to, user.id, note ?? null);
    // Cash on delivery is settled when the parcel is delivered.
    if (to === 'DELIVERED' && order.paymentId) {
      await tx.payment.updateMany({
        where: { id: order.paymentId, method: 'CASH_ON_DELIVERY', status: 'PENDING' },
        data: { status: 'SUCCEEDED' },
      });
    }
  });
  return getOrderFor(user, orderId);
}

import { Prisma } from '@prisma/client';
import { shippingFeeFor } from '../../shared/constants.js';
import type { CheckoutInput } from '../../shared/schemas/commerce.js';
import type { CheckoutResultDTO } from '../../shared/types.js';
import { generateOrderNumber } from '../lib/crypto.js';
import { AppError, Errors } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { decimal, roundMoney, toNumber } from '../lib/money.js';
import { prisma } from '../lib/prisma.js';
import { gatewayFor } from './payments/index.js';
import { releaseStock, reserveStock } from './inventory.service.js';

/**
 * Checkout = Cart → Order(s) → Payment, in three explicit steps:
 *
 *  1. One DB transaction validates the cart, snapshots prices, creates one
 *     Order per seller, reserves inventory atomically and clears the cart.
 *     Any failure rolls everything back.
 *  2. The payment gateway is called OUTSIDE the transaction (never hold row
 *     locks during network I/O).
 *  3. A second transaction records the payment outcome. On decline the
 *     orders are cancelled, stock is released and the cart restored.
 */
export async function checkout(userId: string, input: CheckoutInput): Promise<CheckoutResultDTO> {
  const address = await prisma.address.findFirst({ where: { id: input.addressId, userId } });
  if (!address) throw Errors.validation({ addressId: ['Select a valid shipping address.'] });

  const method = input.paymentMethod;
  const gateway = gatewayFor(method);

  const { payment, orders, cartSnapshot } = await prisma.$transaction(
    async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { userId },
        include: {
          items: {
            include: {
              product: {
                include: {
                  images: { orderBy: { position: 'asc' }, take: 1 },
                  seller: {
                    select: { id: true, userId: true, user: { select: { status: true } } },
                  },
                },
              },
            },
          },
        },
      });
      if (!cart || cart.items.length === 0) {
        throw Errors.badRequest('Your cart is empty.', 'CART_EMPTY');
      }

      // 1. Validate products & inventory using live DB values (never client prices).
      const problems: Record<string, string[]> = {};
      for (const item of cart.items) {
        const p = item.product;
        if (!p.isActive || p.deletedAt || p.seller.user.status === 'SUSPENDED') {
          problems[item.id] = [`"${p.title}" is no longer available.`];
        } else if (p.seller.userId === userId) {
          problems[item.id] = [`You cannot buy your own listing "${p.title}".`];
        } else if (p.quantity < item.quantity) {
          problems[item.id] = [
            p.quantity === 0
              ? `"${p.title}" is out of stock.`
              : `Only ${p.quantity} of "${p.title}" left.`,
          ];
        }
      }
      if (Object.keys(problems).length) {
        throw new AppError(
          409,
          'CART_INVALID',
          'Some items in your cart need attention.',
          problems,
        );
      }

      // Group by seller → one order per seller.
      const groups = new Map<string, typeof cart.items>();
      for (const item of cart.items) {
        const list = groups.get(item.product.sellerId) ?? [];
        list.push(item);
        groups.set(item.product.sellerId, list);
      }

      let grandTotal = decimal(0);
      const drafts = Array.from(groups.entries()).map(([sellerId, items]) => {
        const subtotal = roundMoney(
          items.reduce((sum, i) => sum.plus(i.product.price.times(i.quantity)), decimal(0)),
        );
        const shippingFee = decimal(shippingFeeFor(toNumber(subtotal)));
        const total = subtotal.plus(shippingFee);
        grandTotal = grandTotal.plus(total);
        return { sellerId, items, subtotal, shippingFee, total };
      });

      const payment = await tx.payment.create({
        data: {
          userId,
          provider: gateway.provider,
          method,
          amount: grandTotal,
          status: 'PENDING',
        },
      });

      const orders = [];
      for (const d of drafts) {
        // 2. Reserve inventory (atomic conditional decrement).
        for (const item of d.items) {
          await reserveStock(tx, item.productId, item.quantity, item.product.title);
        }
        // 3/4. Create order + items with price/title/image snapshots.
        const order = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(),
            buyerId: userId,
            sellerId: d.sellerId,
            paymentId: payment.id,
            status: 'PENDING',
            subtotal: d.subtotal,
            shippingFee: d.shippingFee,
            total: d.total,
            note: input.note ?? null,
            shipFullName: address.fullName,
            shipPhone: address.phone,
            shipLine1: address.line1,
            shipLine2: address.line2,
            shipCity: address.city,
            shipProvince: address.province,
            shipPostalCode: address.postalCode,
            shipCountry: address.country,
            items: {
              create: d.items.map((i) => ({
                productId: i.productId,
                productTitle: i.product.title,
                productImage: i.product.images[0]?.url ?? null,
                unitPrice: i.product.price,
                quantity: i.quantity,
                lineTotal: roundMoney(i.product.price.times(i.quantity)),
              })),
            },
            events: { create: { status: 'PENDING', note: 'Order placed.', changedById: userId } },
          },
          select: { id: true, orderNumber: true, total: true },
        });
        orders.push(order);
      }

      // 5. Clear cart.
      const cartSnapshot = cart.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
      }));
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      return { payment, orders, cartSnapshot };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 15_000 },
  );

  // Step 2 — talk to the payment gateway outside the DB transaction.
  let result;
  try {
    result = await gateway.charge({
      paymentId: payment.id,
      amount: toNumber(payment.amount),
      currency: payment.currency,
      method,
      simulateFailure: input.simulatePaymentFailure,
    });
  } catch (err) {
    logger.error('payment gateway error', { err, paymentId: payment.id });
    result = {
      status: 'FAILED' as const,
      providerRef: null,
      failureReason: 'Payment service error.',
    };
  }

  // Step 3 — persist the outcome.
  const orderIds = orders.map((o) => o.id);
  if (result.status === 'FAILED') {
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED', failureReason: result.failureReason ?? 'Payment failed.' },
      });
      await tx.order.updateMany({ where: { id: { in: orderIds } }, data: { status: 'CANCELLED' } });
      await tx.orderStatusEvent.createMany({
        data: orderIds.map((orderId) => ({
          orderId,
          status: 'CANCELLED' as const,
          note: `Payment failed: ${result.failureReason ?? 'declined'}`,
        })),
      });
      await releaseStock(tx, cartSnapshot);
      // Restore the cart so the buyer can retry with another method.
      const cart = await tx.cart.upsert({ where: { userId }, update: {}, create: { userId } });
      for (const item of cartSnapshot) {
        await tx.cartItem.upsert({
          where: { cartId_productId: { cartId: cart.id, productId: item.productId } },
          update: { quantity: item.quantity },
          create: { cartId: cart.id, productId: item.productId, quantity: item.quantity },
        });
      }
    });
    throw new AppError(
      402,
      'PAYMENT_FAILED',
      `${result.failureReason ?? 'Payment failed.'} Nothing was charged, your cart has been restored and the attempt is recorded as a cancelled order.`,
    );
  }

  if (result.status === 'SUCCEEDED') {
    await prisma.$transaction([
      prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'SUCCEEDED', providerRef: result.providerRef },
      }),
      prisma.order.updateMany({ where: { id: { in: orderIds } }, data: { status: 'CONFIRMED' } }),
      prisma.orderStatusEvent.createMany({
        data: orderIds.map((orderId) => ({
          orderId,
          status: 'CONFIRMED' as const,
          note: 'Payment authorised by the mock payment provider (simulated — no real charge).',
        })),
      }),
    ]);
  }

  return {
    paymentId: payment.id,
    paymentStatus: result.status,
    orders: orders.map((o) => ({ id: o.id, orderNumber: o.orderNumber, total: toNumber(o.total) })),
  };
}

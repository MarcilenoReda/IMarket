import { Errors } from '../lib/errors.js';
import type { Tx } from '../lib/prisma.js';

/**
 * Atomically reserve stock. The conditional UPDATE (`quantity >= n`) runs
 * under a row lock, so two concurrent checkouts can never both take the last
 * unit, and inventory can never go negative (also enforced by a CHECK).
 */
export async function reserveStock(tx: Tx, productId: string, quantity: number, title: string) {
  const { count } = await tx.product.updateMany({
    where: { id: productId, quantity: { gte: quantity }, isActive: true, deletedAt: null },
    data: { quantity: { decrement: quantity }, soldCount: { increment: quantity } },
  });
  if (count === 0) {
    throw Errors.conflict(
      `"${title}" no longer has enough stock. Please review your cart.`,
      'INSUFFICIENT_STOCK',
    );
  }
}

/** Return stock after a cancellation or failed payment. */
export async function releaseStock(tx: Tx, items: { productId: string; quantity: number }[]) {
  for (const item of items) {
    await tx.product.update({
      where: { id: item.productId },
      data: { quantity: { increment: item.quantity }, soldCount: { decrement: item.quantity } },
    });
  }
}

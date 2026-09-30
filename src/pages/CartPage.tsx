import { useState } from 'react';
import { Link } from 'react-router';
import { AlertTriangle, ShoppingBag, Store, Trash2 } from 'lucide-react';
import { SHIPPING } from '@shared/constants';
import type { CartItemDTO } from '@shared/types';
import { formatPrice } from '@/lib/format';
import { usePageMeta } from '@/lib/seo';
import { useCart, useCartMutations } from '@/hooks/useCart';
import {
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  QuantityStepper,
  Skeleton,
} from '@/components/ui';

const ISSUE_TEXT: Record<NonNullable<CartItemDTO['issue']>, string> = {
  UNAVAILABLE: 'No longer available — remove it to continue.',
  OUT_OF_STOCK: 'Sold out — remove it to continue.',
  INSUFFICIENT_STOCK: 'Not enough stock for this quantity.',
};

function CartLine({ item }: { item: CartItemDTO }) {
  const { update, remove } = useCartMutations();
  const p = item.product;
  const busy =
    (update.isPending && update.variables?.itemId === item.id) ||
    (remove.isPending && remove.variables === item.id);
  return (
    <li className={`flex gap-4 py-5 ${busy ? 'opacity-60' : ''}`}>
      <Link
        to={`/products/${p.id}`}
        className="border-border bg-surface-2 size-20 shrink-0 overflow-hidden rounded-lg border sm:size-24"
      >
        {p.image && (
          <img src={p.image.url} alt={p.title} className="size-full object-cover" loading="lazy" />
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to={`/products/${p.id}`}
              className="line-clamp-2 text-sm font-medium hover:underline"
            >
              {p.title}
            </Link>
            <p className="text-muted tabular mt-0.5 text-sm">{formatPrice(p.price)} each</p>
          </div>
          <p className="tabular shrink-0 font-semibold">{formatPrice(item.lineTotal)}</p>
        </div>
        {item.issue && (
          <p
            className="text-danger mt-2 inline-flex items-center gap-1.5 text-xs font-medium"
            role="alert"
          >
            <AlertTriangle className="size-3.5" aria-hidden="true" /> {ISSUE_TEXT[item.issue]}
            {item.issue === 'INSUFFICIENT_STOCK' && ` Only ${item.availableQuantity} left.`}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          {item.issue === 'UNAVAILABLE' || item.issue === 'OUT_OF_STOCK' ? (
            <span className="text-muted text-xs">Qty {item.quantity}</span>
          ) : (
            <QuantityStepper
              size="sm"
              value={item.quantity}
              max={Math.max(item.availableQuantity, 1)}
              disabled={busy}
              label={`Quantity for ${p.title}`}
              onChange={(q) => update.mutate({ itemId: item.id, quantity: q })}
            />
          )}
          <Button
            variant="ghost"
            size="sm"
            className="text-muted hover:text-danger"
            onClick={() => remove.mutate(item.id)}
            disabled={busy}
            leftIcon={<Trash2 className="size-4" />}
          >
            Remove
          </Button>
        </div>
      </div>
    </li>
  );
}

export function OrderTotals({
  subtotal,
  shipping,
  total,
  children,
}: {
  subtotal: number;
  shipping: number;
  total: number;
  children?: React.ReactNode;
}) {
  return (
    <dl className="space-y-2.5 text-sm">
      {children}
      <div className="flex justify-between">
        <dt className="text-muted">Subtotal</dt>
        <dd className="tabular">{formatPrice(subtotal)}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-muted">Shipping</dt>
        <dd className="tabular">{shipping === 0 ? 'Free' : formatPrice(shipping)}</dd>
      </div>
      <div className="border-border flex justify-between border-t pt-3 text-base font-semibold">
        <dt>Total</dt>
        <dd className="tabular">{formatPrice(total)}</dd>
      </div>
    </dl>
  );
}

export default function CartPage() {
  usePageMeta({ title: 'Cart', noIndex: true });
  const cart = useCart();
  const { clear } = useCartMutations();
  const [confirmClear, setConfirmClear] = useState(false);

  if (cart.isError)
    return (
      <div className="container-app py-12">
        <ErrorState error={cart.error} onRetry={() => cart.refetch()} />
      </div>
    );

  const c = cart.data;
  return (
    <div className="container-app py-8">
      <h1 className="text-2xl font-semibold sm:text-3xl">Your cart</h1>
      {!c ? (
        <div
          className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]"
          role="status"
          aria-label="Loading cart"
        >
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-56 rounded-xl" />
        </div>
      ) : c.items.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={<ShoppingBag />}
          title="Your cart is empty."
          description="Discover something you'll love."
          action={<ButtonLink to="/marketplace">Start shopping</ButtonLink>}
        />
      ) : (
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-5">
            {c.groups.map((g) => (
              <Card key={g.seller.id} className="px-5">
                <div className="border-border flex items-center justify-between gap-3 border-b py-3.5">
                  <Link
                    to={`/sellers/${g.seller.id}`}
                    className="inline-flex items-center gap-2 text-sm font-semibold hover:underline"
                  >
                    <Store className="text-muted size-4" aria-hidden="true" /> {g.seller.storeName}
                  </Link>
                  <span className="text-muted text-xs">
                    {g.shippingFee === 0 && g.subtotal > 0
                      ? 'Free shipping'
                      : `Add ${formatPrice(Math.max(0, SHIPPING.freeShippingThreshold - g.subtotal))} for free shipping`}
                  </span>
                </div>
                <ul className="divide-border divide-y">
                  {g.items.map((item) => (
                    <CartLine key={item.id} item={item} />
                  ))}
                </ul>
              </Card>
            ))}
            <Button
              variant="ghost"
              size="sm"
              className="text-muted"
              onClick={() => setConfirmClear(true)}
              leftIcon={<Trash2 className="size-4" />}
            >
              Clear cart
            </Button>
          </div>
          <aside>
            <Card className="sticky top-24 p-5">
              <h2 className="mb-4 text-base font-semibold">Order summary</h2>
              <OrderTotals subtotal={c.subtotal} shipping={c.shippingTotal} total={c.total}>
                <div className="flex justify-between">
                  <dt className="text-muted">Items</dt>
                  <dd className="tabular">{c.itemCount}</dd>
                </div>
              </OrderTotals>
              <p className="text-muted mt-3 text-xs">
                Shipping is charged per seller. Each seller ships their items separately.
              </p>
              {c.hasIssues && (
                <p
                  className="bg-warning-soft text-warning mt-4 rounded-lg px-3 py-2 text-xs font-medium"
                  role="alert"
                >
                  Some items need attention before you can check out.
                </p>
              )}
              <ButtonLink
                to="/checkout"
                size="lg"
                className={`mt-5 w-full ${c.hasIssues ? 'pointer-events-none opacity-50' : ''}`}
                aria-disabled={c.hasIssues}
              >
                Proceed to checkout
              </ButtonLink>
              <Link
                to="/marketplace"
                className="text-primary mt-3 block text-center text-sm font-medium hover:underline"
              >
                Continue shopping
              </Link>
            </Card>
          </aside>
        </div>
      )}
      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => clear.mutate(undefined, { onSettled: () => setConfirmClear(false) })}
        loading={clear.isPending}
        title="Clear your cart?"
        description="All items will be removed. This can't be undone."
        confirmLabel="Clear cart"
      />
    </div>
  );
}

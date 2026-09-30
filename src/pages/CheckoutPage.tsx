import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, CreditCard, FlaskConical, Info, Lock, MapPin, Plus } from 'lucide-react';
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS, type PaymentMethod } from '@shared/constants';
import { ApiError, errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { qk } from '@/lib/queryClient';
import { usePageMeta } from '@/lib/seo';
import { useCart } from '@/hooks/useCart';
import { accountService } from '@/services/account';
import { orderService } from '@/services/shop';
import {
  Button,
  Card,
  Checkbox,
  Field,
  Modal,
  Skeleton,
  Textarea,
  useToast,
} from '@/components/ui';
import { AddressForm, AddressText } from '@/features/account/AddressForm';
import { FormAlert } from '@/features/auth/AuthCard';
import { OrderTotals } from './CartPage';

const METHOD_ICON: Record<PaymentMethod, typeof CreditCard> = {
  MOCK_CARD: CreditCard,
  CASH_ON_DELIVERY: Banknote,
};
const METHOD_HINT: Record<PaymentMethod, string> = {
  MOCK_CARD: 'Demo card payment — authorised by a simulated gateway. No real money moves.',
  CASH_ON_DELIVERY: 'Pay the courier in cash when your items arrive.',
};

export default function CheckoutPage() {
  usePageMeta({ title: 'Checkout', noIndex: true });
  const cart = useCart();
  const addresses = useQuery({ queryKey: qk.addresses, queryFn: accountService.addresses });
  const qc = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();

  const [chosenAddressId, setAddressId] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('MOCK_CARD');
  const [note, setNote] = useState('');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fallbackAddress = addresses.data?.find((a) => a.isDefault) ?? addresses.data?.[0];
  const addressId = addresses.data?.some((a) => a.id === chosenAddressId)
    ? chosenAddressId
    : (fallbackAddress?.id ?? null);

  const placeOrder = useMutation({
    mutationFn: () =>
      orderService.checkout({
        addressId: addressId!,
        paymentMethod: method,
        note: note || undefined,
        simulatePaymentFailure: method === 'MOCK_CARD' && simulateFailure,
      }),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: qk.cart });
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      navigate('/orders?placed=' + result.orders.map((o) => o.orderNumber).join(','), {
        replace: true,
      });
      toast.success(
        result.orders.length > 1 ? `${result.orders.length} orders placed` : 'Order placed',
        'You can track progress from your orders page.',
      );
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'PAYMENT_FAILED') {
        setError(err.message);
      } else {
        setError(errorMessage(err));
      }
      qc.invalidateQueries({ queryKey: qk.cart });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
  });

  const c = cart.data;
  if (c && c.items.length === 0 && !placeOrder.isPending && !placeOrder.isSuccess)
    return <Navigate to="/cart" replace />;

  return (
    <div className="container-app py-8">
      <h1 className="text-2xl font-semibold sm:text-3xl">Checkout</h1>
      <p className="text-muted mt-1 inline-flex items-center gap-1.5 text-sm">
        <Lock className="size-3.5" aria-hidden="true" /> Your order is created only after payment is
        confirmed.
      </p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <FormAlert message={error} />
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <MapPin className="text-muted size-4" aria-hidden="true" /> Shipping address
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setAddOpen(true)}
                leftIcon={<Plus className="size-4" />}
              >
                Add new
              </Button>
            </div>
            {!addresses.data ? (
              <Skeleton className="h-24 w-full rounded-lg" />
            ) : addresses.data.length === 0 ? (
              <div className="border-border-strong rounded-lg border border-dashed p-5 text-center">
                <p className="text-muted text-sm">You don't have a saved address yet.</p>
                <Button className="mt-3" size="sm" onClick={() => setAddOpen(true)}>
                  Add shipping address
                </Button>
              </div>
            ) : (
              <div
                className="grid gap-3 sm:grid-cols-2"
                role="radiogroup"
                aria-label="Shipping address"
              >
                {addresses.data.map((a) => (
                  <label
                    key={a.id}
                    className={cn(
                      'flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors',
                      addressId === a.id
                        ? 'border-primary bg-primary-soft/40 ring-primary ring-1'
                        : 'border-border hover:border-border-strong',
                    )}
                  >
                    <input
                      type="radio"
                      name="address"
                      className="mt-1 accent-[var(--primary)]"
                      checked={addressId === a.id}
                      onChange={() => setAddressId(a.id)}
                    />
                    <div className="min-w-0">
                      <p className="mb-1 text-sm font-semibold">
                        {a.label}
                        {a.isDefault && (
                          <span className="text-primary ml-2 text-xs font-medium">Default</span>
                        )}
                      </p>
                      <AddressText a={a} />
                    </div>
                  </label>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
              <CreditCard className="text-muted size-4" aria-hidden="true" /> Payment method
            </h2>
            <div className="space-y-3" role="radiogroup" aria-label="Payment method">
              {PAYMENT_METHODS.map((m) => {
                const Icon = METHOD_ICON[m];
                return (
                  <label
                    key={m}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors',
                      method === m
                        ? 'border-primary bg-primary-soft/40 ring-primary ring-1'
                        : 'border-border hover:border-border-strong',
                    )}
                  >
                    <input
                      type="radio"
                      name="payment"
                      className="mt-1 accent-[var(--primary)]"
                      checked={method === m}
                      onChange={() => setMethod(m)}
                    />
                    <Icon className="text-muted mt-0.5 size-5" aria-hidden="true" />
                    <span>
                      <span className="block text-sm font-semibold">
                        {PAYMENT_METHOD_LABELS[m]}
                      </span>
                      <span className="text-muted block text-xs">{METHOD_HINT[m]}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            {method === 'MOCK_CARD' && (
              <div className="bg-info-soft text-info mt-4 rounded-lg p-4 text-sm">
                <p className="flex items-start gap-2">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> MarketHub is
                  running in demo mode. Card payments are simulated and no card details are
                  collected.
                </p>
                <Checkbox
                  className="text-text mt-3"
                  label={
                    <span className="inline-flex items-center gap-1.5">
                      <FlaskConical className="size-3.5" aria-hidden="true" /> Simulate a declined
                      payment
                    </span>
                  }
                  checked={simulateFailure}
                  onChange={(e) => setSimulateFailure(e.target.checked)}
                />
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <Field
              label="Note to seller (optional)"
              htmlFor="order-note"
              hint="Delivery instructions, preferred time, etc."
            >
              <Textarea
                id="order-note"
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
              />
            </Field>
          </Card>
        </div>

        <aside>
          <Card className="sticky top-24 p-5">
            <h2 className="mb-4 text-base font-semibold">Order summary</h2>
            {!c ? (
              <Skeleton className="h-48" />
            ) : (
              <>
                <div className="max-h-80 space-y-4 overflow-y-auto pr-1">
                  {c.groups.map((g) => (
                    <div key={g.seller.id}>
                      <p className="text-faint mb-2 text-xs font-semibold tracking-wide uppercase">
                        {g.seller.storeName}
                      </p>
                      <ul className="space-y-2">
                        {g.items.map((i) => (
                          <li key={i.id} className="flex items-center gap-3 text-sm">
                            <span className="bg-surface-2 size-11 shrink-0 overflow-hidden rounded-md">
                              {i.product.image && (
                                <img
                                  src={i.product.image.url}
                                  alt=""
                                  className="size-full object-cover"
                                />
                              )}
                            </span>
                            <span className="line-clamp-2 min-w-0 flex-1">
                              {i.product.title} <span className="text-muted">× {i.quantity}</span>
                            </span>
                            <span className="tabular shrink-0">{formatPrice(i.lineTotal)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
                <div className="border-border mt-5 border-t pt-4">
                  <OrderTotals subtotal={c.subtotal} shipping={c.shippingTotal} total={c.total} />
                </div>
                {c.groups.length > 1 && (
                  <p className="text-muted mt-3 text-xs">
                    This creates {c.groups.length} orders — one per seller.
                  </p>
                )}
                {c.hasIssues && (
                  <p className="text-danger mt-3 text-xs font-medium" role="alert">
                    Some items changed.{' '}
                    <Link to="/cart" className="underline">
                      Review your cart
                    </Link>
                    .
                  </p>
                )}
                <Button
                  size="lg"
                  className="mt-5 w-full"
                  disabled={!addressId || c.hasIssues}
                  loading={placeOrder.isPending}
                  onClick={() => {
                    setError(null);
                    placeOrder.mutate();
                  }}
                >
                  {method === 'CASH_ON_DELIVERY' ? 'Place order' : `Pay ${formatPrice(c.total)}`}
                </Button>
                {!addressId && addresses.data && (
                  <p className="text-muted mt-2 text-center text-xs">
                    Add a shipping address to continue.
                  </p>
                )}
              </>
            )}
          </Card>
        </aside>
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add shipping address"
        size="lg"
      >
        <AddressForm
          onCancel={() => setAddOpen(false)}
          onDone={(a) => {
            setAddressId(a.id);
            setAddOpen(false);
          }}
        />
      </Modal>
    </div>
  );
}

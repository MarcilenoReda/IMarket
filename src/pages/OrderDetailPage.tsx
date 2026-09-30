import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Ban, FlaskConical, MessageSquareText, Package, Star } from 'lucide-react';
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, type OrderStatus } from '@shared/constants';
import { ApiError, errorMessage } from '@/lib/api';
import { formatDateTime, formatPrice } from '@/lib/format';
import { qk } from '@/lib/queryClient';
import { usePageMeta } from '@/lib/seo';
import { useAuth } from '@/features/auth/AuthProvider';
import { adminService } from '@/services/admin';
import { sellerService } from '@/services/seller';
import { orderService } from '@/services/shop';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Skeleton,
  useToast,
} from '@/components/ui';
import { OrderStatusBadge, OrderTimeline } from '@/components/order/OrderStatus';
import { AddressText } from '@/features/account/AddressForm';
import { ReviewDialog } from '@/features/checkout/ReviewDialog';
import { OrderTotals } from './CartPage';

export default function OrderDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [reviewItem, setReviewItem] = useState<{
    id: string;
    productTitle: string;
    productId: string;
  } | null>(null);
  const [pendingStatus, setPendingStatus] = useState<OrderStatus | null>(null);
  const [statusNote, setStatusNote] = useState('');

  const order = useQuery({ queryKey: qk.order(id), queryFn: () => orderService.detail(id) });
  const o = order.data;
  usePageMeta({ title: o ? `Order ${o.orderNumber}` : 'Order', noIndex: true });

  const isBuyer = o && user?.id === o.buyer.id;
  const isSellerView = o && user?.sellerProfile?.id === o.seller.id;

  const onUpdated = (data: Awaited<ReturnType<typeof orderService.detail>>, message: string) => {
    qc.setQueryData(qk.order(id), data);
    void qc.invalidateQueries({ queryKey: ['orders', 'list'] });
    void qc.invalidateQueries({ queryKey: ['seller'] });
    void qc.invalidateQueries({ queryKey: ['admin'] });
    toast.success(message);
  };

  const cancel = useMutation({
    mutationFn: () => orderService.cancel(id),
    onSuccess: (d) => {
      onUpdated(d, 'Order cancelled');
      setConfirmCancel(false);
    },
    onError: (err) => toast.error('Could not cancel', errorMessage(err)),
  });
  const transition = useMutation({
    mutationFn: (status: OrderStatus) =>
      isSellerView
        ? sellerService.updateOrderStatus(id, status, statusNote || undefined)
        : adminService.updateOrderStatus(id, status),
    onSuccess: (d) => {
      onUpdated(d, `Order marked ${ORDER_STATUS_LABELS[d.status].toLowerCase()}`);
      setPendingStatus(null);
      setStatusNote('');
    },
    onError: (err) => toast.error('Status not updated', errorMessage(err)),
  });

  if (order.isLoading) {
    return (
      <div className="container-app max-w-5xl space-y-4 py-8">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }
  if (order.isError || !o) {
    if (order.error instanceof ApiError && [400, 403, 404].includes(order.error.status)) {
      return (
        <div className="container-app py-16">
          <EmptyState
            icon={<Package />}
            title="Order not found."
            description="It may belong to another account or the link is incorrect."
            action={<ButtonLink to="/orders">View my orders</ButtonLink>}
          />
        </div>
      );
    }
    return (
      <div className="container-app py-16">
        <ErrorState error={order.error} onRetry={() => order.refetch()} />
      </div>
    );
  }

  const backTo = isBuyer ? '/orders' : isSellerView ? '/seller/orders' : '/admin/orders';

  return (
    <div className="container-app max-w-5xl py-8">
      <Link
        to={backTo}
        className="text-muted hover:text-text inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Back to orders
      </Link>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight tabular-nums">{o.orderNumber}</h1>
            <OrderStatusBadge status={o.status} />
          </div>
          <p className="text-muted mt-1 text-sm">
            Placed {formatDateTime(o.createdAt)} · sold by{' '}
            <Link to={`/sellers/${o.seller.id}`} className="text-text font-medium hover:underline">
              {o.seller.storeName}
            </Link>
          </p>
        </div>
        {o.canCancel && (
          <Button
            variant="outline"
            leftIcon={<Ban className="size-4" />}
            onClick={() => setConfirmCancel(true)}
          >
            Cancel order
          </Button>
        )}
      </div>

      {o.allowedTransitions.length > 0 && (
        <Card className="border-primary/30 bg-primary-soft/30 mt-6 p-5">
          <h2 className="text-sm font-semibold">Update fulfilment</h2>
          <p className="text-muted mt-0.5 text-xs">
            The buyer sees each change on their order timeline.
          </p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            {isSellerView && (
              <Field label="Note for the buyer (optional)" htmlFor="status-note" className="flex-1">
                <Input
                  id="status-note"
                  maxLength={255}
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="e.g. Tracking number LBC-123456"
                />
              </Field>
            )}
            <div className="flex flex-wrap gap-2">
              {o.allowedTransitions.map((s) => (
                <Button
                  key={s}
                  variant={s === 'CANCELLED' ? 'outline' : 'primary'}
                  onClick={() => (s === 'CANCELLED' ? setPendingStatus(s) : transition.mutate(s))}
                  loading={transition.isPending && transition.variables === s}
                >
                  {s === 'CANCELLED'
                    ? 'Cancel order'
                    : `Mark ${ORDER_STATUS_LABELS[s].toLowerCase()}`}
                </Button>
              ))}
            </div>
          </div>
        </Card>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <h2 className="border-border border-b px-5 py-4 text-base font-semibold">Items</h2>
            <ul className="divide-border divide-y">
              {o.items.map((item) => (
                <li key={item.id} className="flex gap-4 px-5 py-4">
                  <Link
                    to={`/products/${item.productId}`}
                    className="bg-surface-2 size-16 shrink-0 overflow-hidden rounded-lg"
                  >
                    {item.productImage && (
                      <img
                        src={item.productImage}
                        alt=""
                        className="size-full object-cover"
                        loading="lazy"
                      />
                    )}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/products/${item.productId}`}
                      className="line-clamp-2 text-sm font-medium hover:underline"
                    >
                      {item.productTitle}
                    </Link>
                    <p className="text-muted tabular mt-0.5 text-sm">
                      {formatPrice(item.unitPrice)} × {item.quantity}
                    </p>
                    {isBuyer &&
                      o.status === 'DELIVERED' &&
                      (item.review ? (
                        <Badge
                          tone="success"
                          className="mt-2"
                          icon={<Star className="size-3" fill="currentColor" aria-hidden="true" />}
                        >
                          You rated {item.review.rating}/5
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="mt-2"
                          leftIcon={<MessageSquareText className="size-4" />}
                          onClick={() => setReviewItem(item)}
                        >
                          Write a review
                        </Button>
                      ))}
                  </div>
                  <p className="tabular shrink-0 font-semibold">{formatPrice(item.lineTotal)}</p>
                </li>
              ))}
            </ul>
            <div className="border-border border-t px-5 py-4">
              <OrderTotals subtotal={o.subtotal} shipping={o.shippingFee} total={o.total} />
            </div>
          </Card>

          <div className="grid gap-6 sm:grid-cols-2">
            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold">Shipping to</h2>
              <AddressText a={o.shippingAddress} />
              {o.note && (
                <p className="bg-surface-2 mt-3 rounded-lg p-3 text-sm">
                  <span className="font-medium">Buyer note:</span> {o.note}
                </p>
              )}
            </Card>
            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold">Payment</h2>
              {o.payment ? (
                <dl className="space-y-1.5 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Method</dt>
                    <dd>{PAYMENT_METHOD_LABELS[o.payment.method]}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Status</dt>
                    <dd className="capitalize">
                      {o.payment.status.toLowerCase().replace('_', ' ')}
                    </dd>
                  </div>
                  {o.payment.providerRef && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted">Reference</dt>
                      <dd className="truncate font-mono text-xs">{o.payment.providerRef}</dd>
                    </div>
                  )}
                  {o.payment.provider === 'MOCK' && (
                    <p className="text-muted flex items-center gap-1.5 pt-2 text-xs">
                      <FlaskConical className="size-3.5" aria-hidden="true" /> Simulated demo
                      payment — no real charge was made.
                    </p>
                  )}
                </dl>
              ) : (
                <p className="text-muted text-sm">No payment record.</p>
              )}
            </Card>
          </div>
          {!isBuyer && (
            <Card className="p-5">
              <h2 className="mb-2 text-sm font-semibold">Buyer</h2>
              <p className="text-sm">
                {o.buyer.name} <span className="text-muted">· {o.buyer.email}</span>
              </p>
            </Card>
          )}
        </div>

        <aside>
          <Card className="p-5">
            <h2 className="mb-5 text-base font-semibold">Order status</h2>
            <OrderTimeline status={o.status} events={o.events} />
          </Card>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => cancel.mutate()}
        loading={cancel.isPending}
        title="Cancel this order?"
        description="Items return to the seller's stock. A card payment is marked refunded."
        confirmLabel="Cancel order"
      />
      <ConfirmDialog
        open={pendingStatus === 'CANCELLED'}
        onClose={() => setPendingStatus(null)}
        onConfirm={() => transition.mutate('CANCELLED')}
        loading={transition.isPending}
        title="Cancel this order?"
        description="Stock will be restored and the buyer will be notified on their timeline."
        confirmLabel="Cancel order"
      />
      <ReviewDialog item={reviewItem} onClose={() => setReviewItem(null)} />
    </div>
  );
}

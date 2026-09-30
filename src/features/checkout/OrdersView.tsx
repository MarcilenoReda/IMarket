import { useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CheckCircle2, Package } from 'lucide-react';
import { ORDER_STATUSES, ORDER_STATUS_LABELS, type OrderStatus } from '@shared/constants';
import { cn } from '@/lib/cn';
import { qk } from '@/lib/queryClient';
import { orderService } from '@/services/shop';
import { ButtonLink, EmptyState, ErrorState, Pagination, Skeleton } from '@/components/ui';
import { OrderCardList } from './OrderList';

export function StatusTabs({
  value,
  onChange,
}: {
  value: OrderStatus | undefined;
  onChange: (s: OrderStatus | undefined) => void;
}) {
  return (
    <div
      className="-mx-4 mb-5 scrollbar-none overflow-x-auto px-4 sm:mx-0 sm:px-0"
      role="tablist"
      aria-label="Filter by status"
    >
      <div className="flex gap-1.5">
        {[undefined, ...ORDER_STATUSES].map((s) => (
          <button
            key={s ?? 'all'}
            role="tab"
            aria-selected={value === s}
            onClick={() => onChange(s)}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
              value === s
                ? 'border-text bg-text text-bg'
                : 'border-border text-muted hover:border-border-strong hover:text-text',
            )}
          >
            {s ? ORDER_STATUS_LABELS[s] : 'All'}
          </button>
        ))}
      </div>
    </div>
  );
}

export function BuyerOrders() {
  const [params, setParams] = useSearchParams();
  const status = (ORDER_STATUSES as readonly string[]).includes(params.get('status') ?? '')
    ? (params.get('status') as OrderStatus)
    : undefined;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const placed = params.get('placed');
  const orders = useQuery({
    queryKey: qk.orders({ status, page }),
    queryFn: () => orderService.list({ status, page }),
    placeholderData: keepPreviousData,
  });

  const set = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    next.delete('placed');
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next);
  };

  return (
    <>
      {placed && (
        <div
          className="border-success/30 bg-success-soft text-success mb-5 flex items-start gap-3 rounded-xl border p-4 text-sm"
          role="status"
        >
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Thank you — your order{placed.includes(',') ? 's were' : ' was'} placed.
            </p>
            <p className="mt-0.5">
              Order {placed.split(',').join(', ')}. Sellers have been notified and will confirm
              shortly.
            </p>
          </div>
        </div>
      )}
      <StatusTabs value={status} onChange={(s) => set({ status: s, page: undefined })} />
      {orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
      ) : !orders.data ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : orders.data.items.length === 0 ? (
        <EmptyState
          icon={<Package />}
          title={
            status ? `No ${ORDER_STATUS_LABELS[status].toLowerCase()} orders` : 'No orders yet'
          }
          description="When you buy something, it will show up here."
          action={<ButtonLink to="/marketplace">Start shopping</ButtonLink>}
        />
      ) : (
        <>
          <OrderCardList orders={orders.data.items} />
          <Pagination
            className="mt-6"
            meta={orders.data.meta}
            onPageChange={(p) => set({ page: String(p) })}
          />
        </>
      )}
    </>
  );
}

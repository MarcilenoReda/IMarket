import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import type { OrderSummaryDTO } from '@shared/types';
import { formatDate, formatPrice, pluralize } from '@/lib/format';
import { OrderStatusBadge } from '@/components/order/OrderStatus';

/** Card list used on mobile and for buyers; tables are used on wide seller/admin screens. */
export function OrderCardList({
  orders,
  perspective = 'buyer',
}: {
  orders: OrderSummaryDTO[];
  perspective?: 'buyer' | 'seller';
}) {
  return (
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.id}>
          <Link
            to={`/orders/${o.id}`}
            className="border-border bg-surface hover:border-border-strong flex items-center gap-4 rounded-xl border p-4 transition-[border-color,box-shadow] hover:shadow-sm"
          >
            <div className="flex shrink-0 -space-x-3">
              {o.previewImages.slice(0, 3).map((src, i) => (
                <img
                  key={i}
                  src={src}
                  alt=""
                  className="border-surface size-12 rounded-lg border-2 object-cover"
                  loading="lazy"
                />
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold tabular-nums">{o.orderNumber}</p>
                <OrderStatusBadge status={o.status} />
              </div>
              <p className="text-muted mt-1 truncate text-sm">
                {perspective === 'buyer' ? o.seller.storeName : o.buyer.name} ·{' '}
                {pluralize(o.itemCount, 'item')} · {formatDate(o.createdAt)}
              </p>
            </div>
            <p className="tabular shrink-0 font-semibold">{formatPrice(o.total)}</p>
            <ChevronRight className="text-faint size-4 shrink-0" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

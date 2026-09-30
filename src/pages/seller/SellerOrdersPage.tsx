import { Link, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, ShoppingCart } from 'lucide-react';
import { ORDER_STATUSES, type OrderStatus } from '@shared/constants';
import type { OrderSummaryDTO } from '@shared/types';
import { formatDate, formatPrice } from '@/lib/format';
import { qk } from '@/lib/queryClient';
import { useSearchParamInput } from '@/hooks/useSearchParamInput';
import { sellerService } from '@/services/seller';
import {
  EmptyState,
  ErrorState,
  Input,
  Pagination,
  Table,
  TableSkeleton,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { OrderStatusBadge } from '@/components/order/OrderStatus';
import { PageHeader } from '@/layouts/DashboardLayout';
import { OrderCardList } from '@/features/checkout/OrderList';
import { StatusTabs } from '@/features/checkout/OrdersView';

export function OrdersTable({
  orders,
  showSeller,
}: {
  orders: OrderSummaryDTO[];
  showSeller?: boolean;
}) {
  return (
    <Table>
      <THead>
        <tr>
          <TH>Order</TH>
          <TH>Buyer</TH>
          {showSeller && <TH>Seller</TH>}
          <TH>Items</TH>
          <TH>Total</TH>
          <TH>Status</TH>
          <TH>Date</TH>
        </tr>
      </THead>
      <TBody>
        {orders.map((o) => (
          <TR key={o.id}>
            <TD>
              <Link
                to={`/orders/${o.id}`}
                className="text-primary font-medium tabular-nums hover:underline"
              >
                {o.orderNumber}
              </Link>
            </TD>
            <TD>
              <span className="block max-w-[12rem] truncate">{o.buyer.name}</span>
            </TD>
            {showSeller && (
              <TD>
                <span className="block max-w-[12rem] truncate">{o.seller.storeName}</span>
              </TD>
            )}
            <TD className="tabular">{o.itemCount}</TD>
            <TD className="tabular font-medium">{formatPrice(o.total)}</TD>
            <TD>
              <OrderStatusBadge status={o.status} />
            </TD>
            <TD className="text-muted whitespace-nowrap">{formatDate(o.createdAt)}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

export function useOrderFilters() {
  const [params, setParams] = useSearchParams();
  const status = (ORDER_STATUSES as readonly string[]).includes(params.get('status') ?? '')
    ? (params.get('status') as OrderStatus)
    : undefined;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [search, setSearch] = useSearchParamInput('q');
  const set = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };
  return { status, page, q: params.get('q') ?? undefined, search, setSearch, set };
}

export default function SellerOrdersPage() {
  const f = useOrderFilters();
  const filters = { status: f.status, page: f.page, q: f.q };
  const orders = useQuery({
    queryKey: qk.sellerOrders(filters),
    queryFn: () => sellerService.orders(filters),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageHeader
        title="Orders"
        description="Open an order to confirm, ship or mark it delivered."
      />
      <div className="mb-4 max-w-md">
        <label htmlFor="so-search" className="sr-only">
          Search orders
        </label>
        <Input
          id="so-search"
          type="search"
          placeholder="Search by order number or buyer"
          value={f.search}
          onChange={(e) => f.setSearch(e.target.value)}
          leftIcon={<Search className="size-4" />}
        />
      </div>
      <StatusTabs value={f.status} onChange={(s) => f.set({ status: s })} />
      {orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
      ) : !orders.data ? (
        <TableSkeleton rows={6} cols={6} />
      ) : orders.data.items.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart />}
          title="No orders found"
          description={
            f.status || f.q ? 'Try another filter.' : 'Orders for your products will appear here.'
          }
        />
      ) : (
        <div className={orders.isFetching ? 'opacity-60' : undefined}>
          <div className="hidden md:block">
            <OrdersTable orders={orders.data.items} />
          </div>
          <div className="md:hidden">
            <OrderCardList orders={orders.data.items} perspective="seller" />
          </div>
          <Pagination
            className="mt-6"
            meta={orders.data.meta}
            onPageChange={(n) => f.set({ page: String(n) })}
          />
        </div>
      )}
    </>
  );
}

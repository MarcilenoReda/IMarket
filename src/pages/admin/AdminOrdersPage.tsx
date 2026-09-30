import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, ShoppingCart } from 'lucide-react';
import { qk } from '@/lib/queryClient';
import { adminService } from '@/services/admin';
import { EmptyState, ErrorState, Input, Pagination, TableSkeleton } from '@/components/ui';
import { PageHeader } from '@/layouts/DashboardLayout';
import { StatusTabs } from '@/features/checkout/OrdersView';
import { OrderCardList } from '@/features/checkout/OrderList';
import { OrdersTable, useOrderFilters } from '../seller/SellerOrdersPage';

export default function AdminOrdersPage() {
  const f = useOrderFilters();
  const filters = { status: f.status, page: f.page, q: f.q };
  const orders = useQuery({
    queryKey: qk.admin.orders(filters),
    queryFn: () => adminService.orders(filters),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageHeader
        title="Orders"
        description="All orders across the marketplace. Open one to intervene on its status."
      />
      <div className="mb-4 max-w-md">
        <label htmlFor="ao-search" className="sr-only">
          Search orders
        </label>
        <Input
          id="ao-search"
          type="search"
          placeholder="Search by order number, buyer or store"
          value={f.search}
          onChange={(e) => f.setSearch(e.target.value)}
          leftIcon={<Search className="size-4" />}
        />
      </div>
      <StatusTabs value={f.status} onChange={(s) => f.set({ status: s })} />
      {orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
      ) : !orders.data ? (
        <TableSkeleton rows={8} cols={7} />
      ) : orders.data.items.length === 0 ? (
        <EmptyState icon={<ShoppingCart />} title="No orders found" />
      ) : (
        <div className={orders.isFetching ? 'opacity-60' : undefined}>
          <div className="hidden md:block">
            <OrdersTable orders={orders.data.items} showSeller />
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

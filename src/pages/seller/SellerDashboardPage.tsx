import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Banknote, Package, PackagePlus, ShoppingCart, Star } from 'lucide-react';
import { formatPrice } from '@/lib/format';
import { qk } from '@/lib/queryClient';
import { sellerService } from '@/services/seller';
import {
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Skeleton,
  StatSkeleton,
} from '@/components/ui';
import { HBarChart, TrendChart } from '@/components/charts/Charts';
import { RangeSelect, StatCard } from '@/components/charts/StatCard';
import { PageHeader } from '@/layouts/DashboardLayout';
import { OrderCardList } from '@/features/checkout/OrderList';

export default function SellerDashboardPage() {
  const [days, setDays] = useState(30);
  const stats = useQuery({
    queryKey: qk.sellerStats(days),
    queryFn: () => sellerService.stats(days),
  });
  const s = stats.data;

  return (
    <>
      <PageHeader
        title="Overview"
        description="Figures are calculated live from your delivered and in-progress orders (cancelled orders excluded)."
        actions={
          <>
            <RangeSelect value={days} onChange={setDays} />
            <ButtonLink to="/seller/products/new">
              <PackagePlus className="size-4" /> Add product
            </ButtonLink>
          </>
        }
      />
      {stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
      ) : !s ? (
        <div className="space-y-6">
          <StatSkeleton />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard
              label="Revenue"
              value={formatPrice(s.revenue)}
              icon={Banknote}
              hint={`Last ${days} days`}
            />
            <StatCard
              label="Orders"
              value={s.totalOrders.toLocaleString()}
              icon={ShoppingCart}
              hint={`${s.pendingOrders} awaiting action`}
            />
            <StatCard
              label="Units sold"
              value={s.unitsSold.toLocaleString()}
              icon={Package}
              hint={`${s.activeProductCount} of ${s.productCount} listings active`}
            />
            <StatCard
              label="Store rating"
              value={s.rating.count ? s.rating.average.toFixed(1) : '–'}
              icon={Star}
              hint={`${s.rating.count} reviews`}
            />
          </div>

          {s.totalOrders === 0 && s.productCount === 0 ? (
            <EmptyState
              icon={<Package />}
              title="No sales yet"
              description="Add your first product — your sales and orders will appear here."
              action={<ButtonLink to="/seller/products/new">Add product</ButtonLink>}
            />
          ) : (
            <>
              <div className="grid gap-6 xl:grid-cols-2">
                <Card>
                  <CardHeader title="Sales" description="Revenue per day" />
                  <div className="p-4">
                    <TrendChart data={s.salesOverTime} format={formatPrice} label="Sales" />
                  </div>
                </Card>
                <Card>
                  <CardHeader title="Orders" description="Orders per day" />
                  <div className="p-4">
                    <TrendChart data={s.ordersOverTime} label="Orders" />
                  </div>
                </Card>
              </div>
              <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
                <Card>
                  <CardHeader title="Top products" description="By units sold" />
                  <div className="p-4">
                    {s.topProducts.length ? (
                      <HBarChart
                        label="Top products by units sold"
                        data={s.topProducts.map((p) => ({ name: p.title, value: p.unitsSold }))}
                        format={(v) => `${v} sold`}
                      />
                    ) : (
                      <p className="text-muted py-8 text-center text-sm">
                        No sales in this period.
                      </p>
                    )}
                  </div>
                </Card>
                <Card>
                  <CardHeader
                    title="Low stock"
                    description={`${s.lowStockCount} products at 5 or fewer`}
                    action={
                      <Link
                        to="/seller/products?status=low_stock"
                        className="text-primary text-sm font-medium hover:underline"
                      >
                        Manage
                      </Link>
                    }
                  />
                  {s.lowStockProducts.length === 0 ? (
                    <p className="text-muted p-5 text-sm">All products are well stocked.</p>
                  ) : (
                    <ul className="divide-border divide-y">
                      {s.lowStockProducts.map((p) => (
                        <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                          <span className="bg-surface-2 size-10 shrink-0 overflow-hidden rounded-md">
                            {p.image && (
                              <img src={p.image} alt="" className="size-full object-cover" />
                            )}
                          </span>
                          <Link
                            to={`/seller/products/${p.id}/edit`}
                            className="min-w-0 flex-1 truncate text-sm font-medium hover:underline"
                          >
                            {p.title}
                          </Link>
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${p.quantity === 0 ? 'text-danger' : 'text-warning'}`}
                          >
                            <AlertTriangle className="size-3.5" aria-hidden="true" />{' '}
                            {p.quantity === 0 ? 'Out of stock' : `${p.quantity} left`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-base font-semibold">Recent orders</h2>
                  <Link
                    to="/seller/orders"
                    className="text-primary text-sm font-medium hover:underline"
                  >
                    View all
                  </Link>
                </div>
                {s.recentOrders.length ? (
                  <OrderCardList orders={s.recentOrders} perspective="seller" />
                ) : (
                  <p className="text-muted text-sm">No orders yet.</p>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </>
  );
}

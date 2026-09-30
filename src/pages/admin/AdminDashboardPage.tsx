import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Banknote, Package, ShoppingCart, Store, Users } from 'lucide-react';
import { ORDER_STATUS_LABELS } from '@shared/constants';
import { formatDate, formatPrice } from '@/lib/format';
import { qk } from '@/lib/queryClient';
import { adminService } from '@/services/admin';
import {
  Avatar,
  Badge,
  Card,
  CardHeader,
  ErrorState,
  Skeleton,
  StatSkeleton,
} from '@/components/ui';
import { HBarChart, TrendChart } from '@/components/charts/Charts';
import { RangeSelect, StatCard } from '@/components/charts/StatCard';
import { PageHeader } from '@/layouts/DashboardLayout';
import { OrderCardList } from '@/features/checkout/OrderList';

export default function AdminDashboardPage() {
  const [days, setDays] = useState(30);
  const stats = useQuery({
    queryKey: qk.admin.stats(days),
    queryFn: () => adminService.stats(days),
  });
  const s = stats.data;
  return (
    <>
      <PageHeader
        title="Admin overview"
        description="Live platform metrics from the database."
        actions={<RangeSelect value={days} onChange={setDays} />}
      />
      {stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
      ) : !s ? (
        <div className="space-y-6">
          <StatSkeleton count={5} />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
            <StatCard label="Users" value={s.totalUsers.toLocaleString()} icon={Users} />
            <StatCard label="Sellers" value={s.totalSellers.toLocaleString()} icon={Store} />
            <StatCard
              label="Products"
              value={s.totalProducts.toLocaleString()}
              icon={Package}
              hint={`${s.activeProducts} active`}
            />
            <StatCard label="Orders" value={s.totalOrders.toLocaleString()} icon={ShoppingCart} />
            <StatCard
              label="Revenue"
              value={formatPrice(s.revenue)}
              icon={Banknote}
              hint="Excludes cancelled"
            />
          </div>
          <div className="grid gap-6 xl:grid-cols-3">
            <Card>
              <CardHeader title="User growth" description={`New sign-ups, last ${days} days`} />
              <div className="p-4">
                <TrendChart data={s.userGrowth} label="User growth" height={200} />
              </div>
            </Card>
            <Card>
              <CardHeader title="Product growth" description="New listings per day" />
              <div className="p-4">
                <TrendChart data={s.productGrowth} label="Product growth" height={200} />
              </div>
            </Card>
            <Card>
              <CardHeader title="Order activity" description="Orders per day" />
              <div className="p-4">
                <TrendChart data={s.orderActivity} label="Order activity" height={200} />
              </div>
            </Card>
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader title="Products by category" />
              <div className="p-4">
                <HBarChart
                  label="Products by category"
                  data={s.productsByCategory.map((c) => ({ name: c.name, value: c.count }))}
                />
              </div>
            </Card>
            <Card>
              <CardHeader title="Orders by status" />
              <ul className="divide-border divide-y">
                {s.ordersByStatus.map((o) => (
                  <li
                    key={o.status}
                    className="flex items-center justify-between px-5 py-3 text-sm"
                  >
                    <Link to={`/admin/orders?status=${o.status}`} className="hover:underline">
                      {ORDER_STATUS_LABELS[o.status]}
                    </Link>
                    <span className="tabular font-semibold">{o.count}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader
                title="Recent registrations"
                action={
                  <Link
                    to="/admin/users"
                    className="text-primary text-sm font-medium hover:underline"
                  >
                    All users
                  </Link>
                }
              />
              <ul className="divide-border divide-y">
                {s.recentUsers.map((u) => (
                  <li key={u.id} className="flex items-center gap-3 px-5 py-3">
                    <Avatar name={u.name} src={u.avatarUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{u.name}</p>
                      <p className="text-muted truncate text-xs">{u.email}</p>
                    </div>
                    <Badge
                      tone={
                        u.role === 'ADMIN' ? 'danger' : u.role === 'SELLER' ? 'primary' : 'neutral'
                      }
                    >
                      {u.role.toLowerCase()}
                    </Badge>
                    <span className="text-muted hidden text-xs sm:inline">
                      {formatDate(u.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold">Recent orders</h2>
                <Link
                  to="/admin/orders"
                  className="text-primary text-sm font-medium hover:underline"
                >
                  All orders
                </Link>
              </div>
              <OrderCardList orders={s.recentOrders.slice(0, 5)} perspective="seller" />
            </section>
          </div>
        </div>
      )}
    </>
  );
}

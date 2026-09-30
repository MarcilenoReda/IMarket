import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { formatPrice } from '@/lib/format';
import { qk } from '@/lib/queryClient';
import { adminService } from '@/services/admin';
import {
  Card,
  CardHeader,
  ErrorState,
  Skeleton,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { HBarChart, TrendChart } from '@/components/charts/Charts';
import { RangeSelect } from '@/components/charts/StatCard';
import { PageHeader } from '@/layouts/DashboardLayout';

export default function AdminReportsPage() {
  const [days, setDays] = useState(30);
  const reports = useQuery({
    queryKey: qk.admin.reports(days),
    queryFn: () => adminService.reports(days),
  });
  const r = reports.data;
  const total = r?.revenueSeries.reduce((s, p) => s + p.value, 0) ?? 0;
  return (
    <>
      <PageHeader
        title="Reports"
        description="Revenue excludes cancelled orders. All figures are computed from order records."
        actions={<RangeSelect value={days} onChange={setDays} />}
      />
      {reports.isError ? (
        <ErrorState error={reports.error} onRetry={() => reports.refetch()} />
      ) : !r ? (
        <div className="space-y-6">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-60 rounded-xl" />
        </div>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Revenue"
              description={`${formatPrice(total)} over the last ${days} days`}
            />
            <div className="p-4">
              <TrendChart
                data={r.revenueSeries}
                format={formatPrice}
                label="Revenue"
                height={280}
              />
            </div>
          </Card>
          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader title="Revenue by category" />
              <div className="p-4">
                {r.revenueByCategory.length ? (
                  <HBarChart
                    label="Revenue by category"
                    data={r.revenueByCategory.map((c) => ({ name: c.name, value: c.revenue }))}
                    format={formatPrice}
                  />
                ) : (
                  <p className="text-muted py-8 text-center text-sm">No sales in this period.</p>
                )}
              </div>
            </Card>
            <Card>
              <CardHeader title="Top sellers" />
              {r.topSellers.length ? (
                <Table>
                  <THead>
                    <tr>
                      <TH>Store</TH>
                      <TH>Orders</TH>
                      <TH className="text-right">Revenue</TH>
                    </tr>
                  </THead>
                  <TBody>
                    {r.topSellers.map((s) => (
                      <TR key={s.id}>
                        <TD>
                          <Link to={`/sellers/${s.id}`} className="font-medium hover:underline">
                            {s.storeName}
                          </Link>
                        </TD>
                        <TD className="tabular">{s.orders}</TD>
                        <TD className="tabular text-right font-medium">{formatPrice(s.revenue)}</TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              ) : (
                <p className="text-muted p-5 text-sm">No sales in this period.</p>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

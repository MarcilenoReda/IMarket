import { Link, useSearchParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, Search } from 'lucide-react';
import type { AdminProductDTO } from '@shared/types';
import { errorMessage } from '@/lib/api';
import { formatDate, formatPrice } from '@/lib/format';
import { qk } from '@/lib/queryClient';
import { useSearchParamInput } from '@/hooks/useSearchParamInput';
import { adminService } from '@/services/admin';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  Pagination,
  Select,
  Table,
  TableSkeleton,
  TBody,
  TD,
  TH,
  THead,
  TR,
  useToast,
} from '@/components/ui';
import { PageHeader } from '@/layouts/DashboardLayout';

const STATUSES = [
  { value: 'all', label: 'All products' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Hidden' },
  { value: 'deleted', label: 'Deleted' },
];

export default function AdminProductsPage() {
  const [params, setParams] = useSearchParams();
  const qc = useQueryClient();
  const toast = useToast();
  const status = STATUSES.find((s) => s.value === params.get('status'))?.value ?? 'all';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [search, setSearch] = useSearchParamInput('q');
  const set = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v && v !== 'all' ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };
  const filters = { status, page, q: params.get('q') ?? undefined };
  const products = useQuery({
    queryKey: qk.admin.products(filters),
    queryFn: () => adminService.products(filters),
    placeholderData: keepPreviousData,
  });
  const moderate = useMutation({
    mutationFn: (p: AdminProductDTO) => adminService.moderateProduct(p.id, !p.isActive),
    onSuccess: (p) => {
      void qc.invalidateQueries({ queryKey: ['admin'] });
      void qc.invalidateQueries({ queryKey: ['products'] });
      toast.success(p.isActive ? 'Product restored' : 'Product hidden', p.title);
    },
    onError: (e) => toast.error('Not updated', errorMessage(e)),
  });

  return (
    <>
      <PageHeader title="Products" description="Moderate listings across all stores." />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <label htmlFor="ap-search" className="sr-only">
            Search products
          </label>
          <Input
            id="ap-search"
            type="search"
            placeholder="Search by title"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="size-4" />}
          />
        </div>
        <label htmlFor="ap-status" className="sr-only">
          Status
        </label>
        <div className="sm:w-48">
          <Select id="ap-status" value={status} onChange={(e) => set({ status: e.target.value })}>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {products.isError ? (
        <ErrorState error={products.error} onRetry={() => products.refetch()} />
      ) : !products.data ? (
        <TableSkeleton rows={8} cols={6} />
      ) : products.data.items.length === 0 ? (
        <EmptyState icon={<Package />} title="No products found" />
      ) : (
        <div className={products.isFetching ? 'opacity-60' : undefined}>
          <Table>
            <THead>
              <tr>
                <TH>Product</TH>
                <TH>Seller</TH>
                <TH>Price</TH>
                <TH>Stock</TH>
                <TH>Status</TH>
                <TH>Listed</TH>
                <TH className="text-right">Action</TH>
              </tr>
            </THead>
            <TBody>
              {products.data.items.map((p) => (
                <TR key={p.id}>
                  <TD>
                    <div className="flex items-center gap-3">
                      <span className="bg-surface-2 size-10 shrink-0 overflow-hidden rounded-md">
                        {p.image && (
                          <img
                            src={p.image.url}
                            alt=""
                            className="size-full object-cover"
                            loading="lazy"
                          />
                        )}
                      </span>
                      <div className="min-w-0">
                        {p.deletedAt ? (
                          <span className="block max-w-[14rem] truncate font-medium">
                            {p.title}
                          </span>
                        ) : (
                          <Link
                            to={`/products/${p.id}`}
                            className="block max-w-[14rem] truncate font-medium hover:underline"
                          >
                            {p.title}
                          </Link>
                        )}
                        <span className="text-muted text-xs">{p.category.name}</span>
                      </div>
                    </div>
                  </TD>
                  <TD>
                    <Link
                      to={`/sellers/${p.seller.id}`}
                      className="block max-w-[10rem] truncate hover:underline"
                    >
                      {p.seller.storeName}
                    </Link>
                  </TD>
                  <TD className="tabular">{formatPrice(p.price)}</TD>
                  <TD className="tabular">{p.quantity}</TD>
                  <TD>
                    {p.deletedAt ? (
                      <Badge tone="danger">Deleted</Badge>
                    ) : p.isActive ? (
                      <Badge tone="success">Active</Badge>
                    ) : (
                      <Badge tone="warning">Hidden</Badge>
                    )}
                  </TD>
                  <TD className="text-muted whitespace-nowrap">{formatDate(p.createdAt)}</TD>
                  <TD className="text-right">
                    {!p.deletedAt && (
                      <Button
                        size="sm"
                        variant={p.isActive ? 'outline' : 'secondary'}
                        onClick={() => moderate.mutate(p)}
                        loading={moderate.isPending && moderate.variables?.id === p.id}
                      >
                        {p.isActive ? 'Hide' : 'Restore'}
                      </Button>
                    )}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <Pagination
            className="mt-6"
            meta={products.data.meta}
            onPageChange={(n) => set({ page: String(n) })}
          />
        </div>
      )}
    </>
  );
}

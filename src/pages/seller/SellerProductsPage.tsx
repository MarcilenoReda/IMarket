import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Boxes,
  Eye,
  EyeOff,
  MoreHorizontal,
  Package,
  PackagePlus,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import type { SellerProductDTO } from '@shared/types';
import type { SellerProductQuery } from '@shared/schemas/product';
import { errorMessage } from '@/lib/api';
import { formatDate, formatPrice } from '@/lib/format';
import { qk } from '@/lib/queryClient';
import { useSearchParamInput } from '@/hooks/useSearchParamInput';
import { sellerService } from '@/services/seller';
import {
  Badge,
  Button,
  ButtonLink,
  ConfirmDialog,
  Dropdown,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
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
import { StockBadge } from '@/components/product/ProductBadges';
import { PageHeader } from '@/layouts/DashboardLayout';

const STATUSES: { value: SellerProductQuery['status']; label: string }[] = [
  { value: 'all', label: 'All products' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'low_stock', label: 'Low stock' },
  { value: 'out_of_stock', label: 'Out of stock' },
];
const SORTS: { value: SellerProductQuery['sort']; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'title', label: 'Name A–Z' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'stock_asc', label: 'Stock: low to high' },
  { value: 'stock_desc', label: 'Stock: high to low' },
];

function InventoryDialog({
  product,
  onClose,
}: {
  product: SellerProductDTO | null;
  onClose: () => void;
}) {
  const [qty, setQty] = useState('');
  const [error, setError] = useState<string | null>(null);
  const qc = useQueryClient();
  const toast = useToast();
  const [syncedFor, setSyncedFor] = useState<SellerProductDTO | null>(null);
  if (product !== syncedFor) {
    setSyncedFor(product);
    if (product) {
      setQty(String(product.quantity));
      setError(null);
    }
  }
  const save = useMutation({
    mutationFn: () => sellerService.setInventory(product!.id, Number(qty)),
    onSuccess: (p) => {
      void qc.invalidateQueries({ queryKey: ['seller'] });
      void qc.invalidateQueries({ queryKey: ['products'] });
      toast.success('Inventory updated', `${p.title}: ${p.quantity} in stock`);
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });
  const submit = () => {
    const n = Number(qty);
    if (qty === '' || !Number.isInteger(n) || n < 0)
      return setError('Enter a whole number of 0 or more.');
    save.mutate();
  };
  return (
    <Modal
      open={Boolean(product)}
      onClose={onClose}
      title="Update inventory"
      description={product?.title}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={save.isPending}>
            Save
          </Button>
        </>
      }
    >
      <Field label="Quantity in stock" htmlFor="inv-qty" error={error ?? undefined}>
        <Input
          id="inv-qty"
          type="number"
          min={0}
          step={1}
          inputMode="numeric"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          aria-invalid={Boolean(error)}
          aria-describedby="inv-qty-msg"
          autoFocus
        />
      </Field>
    </Modal>
  );
}

export default function SellerProductsPage() {
  const [params, setParams] = useSearchParams();
  const qc = useQueryClient();
  const toast = useToast();
  const status = (STATUSES.find((s) => s.value === params.get('status'))?.value ??
    'all') as SellerProductQuery['status'];
  const sort = (SORTS.find((s) => s.value === params.get('sort'))?.value ??
    'newest') as SellerProductQuery['sort'];
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [search, setSearch] = useSearchParamInput('q');
  const [inventoryFor, setInventoryFor] = useState<SellerProductDTO | null>(null);
  const [deleting, setDeleting] = useState<SellerProductDTO | null>(null);

  const set = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) =>
      v && v !== 'all' && !(k === 'sort' && v === 'newest') ? next.set(k, v) : next.delete(k),
    );
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };

  const filters = { q: params.get('q') ?? undefined, status, sort, page, pageSize: 10 };
  const products = useQuery({
    queryKey: qk.sellerProducts(filters),
    queryFn: () => sellerService.products(filters),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['seller'] });
    void qc.invalidateQueries({ queryKey: ['products'] });
  };
  const toggle = useMutation({
    mutationFn: (p: SellerProductDTO) => sellerService.setActive(p.id, !p.isActive),
    onSuccess: (p) => {
      invalidate();
      toast.success(p.isActive ? 'Listing is live' : 'Listing hidden', p.title);
    },
    onError: (err) => toast.error('Could not update listing', errorMessage(err)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => sellerService.remove(id),
    onSuccess: () => {
      invalidate();
      toast.success('Product deleted');
      setDeleting(null);
    },
    onError: (err) => toast.error('Could not delete product', errorMessage(err)),
  });

  const actions = (p: SellerProductDTO) => [
    { label: 'Edit', icon: <Pencil className="size-4" />, to: `/seller/products/${p.id}/edit` },
    {
      label: 'Update inventory',
      icon: <Boxes className="size-4" />,
      onSelect: () => setInventoryFor(p),
    },
    {
      label: p.isActive ? 'Hide from marketplace' : 'Publish',
      icon: p.isActive ? <EyeOff className="size-4" /> : <Eye className="size-4" />,
      onSelect: () => toggle.mutate(p),
    },
    { label: 'View listing', icon: <Package className="size-4" />, to: `/products/${p.id}` },
    {
      label: 'Delete',
      icon: <Trash2 className="size-4" />,
      onSelect: () => setDeleting(p),
      danger: true,
      separatorBefore: true,
    },
  ];

  const data = products.data;

  return (
    <>
      <PageHeader
        title="Products"
        description={data ? `${data.meta.total} products` : 'Manage your listings and stock'}
        actions={
          <ButtonLink to="/seller/products/new">
            <PackagePlus className="size-4" /> Add product
          </ButtonLink>
        }
      />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <label htmlFor="sp-search" className="sr-only">
            Search your products
          </label>
          <Input
            id="sp-search"
            type="search"
            placeholder="Search your products"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="size-4" />}
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <label className="sr-only" htmlFor="sp-status">
            Filter by status
          </label>
          <Select id="sp-status" value={status} onChange={(e) => set({ status: e.target.value })}>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
          <label className="sr-only" htmlFor="sp-sort">
            Sort
          </label>
          <Select id="sp-sort" value={sort} onChange={(e) => set({ sort: e.target.value })}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {products.isError ? (
        <ErrorState error={products.error} onRetry={() => products.refetch()} />
      ) : !data ? (
        <TableSkeleton rows={6} cols={5} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={<Package />}
          title={filters.q || status !== 'all' ? 'No matching products' : 'No products yet'}
          description={
            filters.q || status !== 'all'
              ? 'Try a different search or filter.'
              : 'Create your first listing to start selling.'
          }
          action={<ButtonLink to="/seller/products/new">Add product</ButtonLink>}
        />
      ) : (
        <div className={products.isFetching ? 'opacity-60' : undefined}>
          <div className="hidden md:block">
            <Table>
              <THead>
                <tr>
                  <TH>Product</TH>
                  <TH>Price</TH>
                  <TH>Stock</TH>
                  <TH>Status</TH>
                  <TH>Sold</TH>
                  <TH>Updated</TH>
                  <TH className="text-right">
                    <span className="sr-only">Actions</span>
                  </TH>
                </tr>
              </THead>
              <TBody>
                {data.items.map((p) => (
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
                          <Link
                            to={`/seller/products/${p.id}/edit`}
                            className="block max-w-[16rem] truncate font-medium hover:underline"
                          >
                            {p.title}
                          </Link>
                          <span className="text-muted text-xs">{p.category.name}</span>
                        </div>
                      </div>
                    </TD>
                    <TD className="tabular">{formatPrice(p.price)}</TD>
                    <TD>
                      <button
                        type="button"
                        onClick={() => setInventoryFor(p)}
                        className="tabular hover:bg-surface-3 rounded-md px-1 py-0.5 font-medium"
                        aria-label={`Edit stock for ${p.title}, currently ${p.quantity}`}
                      >
                        {p.quantity}
                      </button>
                    </TD>
                    <TD>
                      {p.isActive ? <StockBadge quantity={p.quantity} /> : <Badge>Hidden</Badge>}
                    </TD>
                    <TD className="tabular">{p.soldCount}</TD>
                    <TD className="text-muted whitespace-nowrap">{formatDate(p.updatedAt)}</TD>
                    <TD className="text-right">
                      <Dropdown
                        label={`Actions for ${p.title}`}
                        trigger={
                          <span className="text-muted hover:bg-surface-3 hover:text-text flex size-8 items-center justify-center rounded-full">
                            <MoreHorizontal className="size-4" />
                          </span>
                        }
                        items={actions(p)}
                      />
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
          <ul className="space-y-3 md:hidden">
            {data.items.map((p) => (
              <li key={p.id} className="border-border bg-surface flex gap-3 rounded-xl border p-3">
                <span className="bg-surface-2 size-16 shrink-0 overflow-hidden rounded-lg">
                  {p.image && (
                    <img
                      src={p.image.url}
                      alt=""
                      className="size-full object-cover"
                      loading="lazy"
                    />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/seller/products/${p.id}/edit`}
                      className="line-clamp-2 text-sm font-medium"
                    >
                      {p.title}
                    </Link>
                    <Dropdown
                      label={`Actions for ${p.title}`}
                      trigger={
                        <span className="text-muted hover:bg-surface-3 hover:text-text flex size-8 items-center justify-center rounded-full">
                          <MoreHorizontal className="size-4" />
                        </span>
                      }
                      items={actions(p)}
                    />
                  </div>
                  <p className="tabular mt-0.5 text-sm font-semibold">{formatPrice(p.price)}</p>
                  <div className="text-muted mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    {p.isActive ? <StockBadge quantity={p.quantity} /> : <Badge>Hidden</Badge>}
                    <span>
                      {p.quantity} in stock · {p.soldCount} sold
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Pagination
            className="mt-6"
            meta={data.meta}
            onPageChange={(n) => set({ page: String(n) })}
          />
        </div>
      )}
      <InventoryDialog product={inventoryFor} onClose={() => setInventoryFor(null)} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        loading={remove.isPending}
        title="Delete this product?"
        description={
          <>
            “{deleting?.title}” will be removed from the marketplace and from shoppers' carts. Past
            orders keep their records.
          </>
        }
        confirmLabel="Delete product"
      />
    </>
  );
}

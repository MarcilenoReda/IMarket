import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PackageSearch, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  PRODUCT_CONDITIONS,
  PRODUCT_SORTS,
  PRODUCT_SORT_LABELS,
  type ProductCondition,
  type ProductSort,
} from '@shared/constants';
import { qk } from '@/lib/queryClient';
import { usePageMeta } from '@/lib/seo';
import { useSearchParamInput } from '@/hooks/useSearchParamInput';
import { useCategories } from '@/hooks/useCategories';
import { catalogService, type ProductFilters } from '@/services/catalog';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Pagination,
  Select,
} from '@/components/ui';
import { FilterPanel, type FilterValues } from '@/components/product/FilterPanel';
import { ProductGrid, ProductGridSkeleton } from '@/components/product/ProductGrid';

const FILTER_KEYS = [
  'category',
  'minPrice',
  'maxPrice',
  'condition',
  'minRating',
  'inStock',
] as const;

export default function MarketplacePage() {
  const [params, setParams] = useSearchParams();
  const categories = useCategories();
  const [filtersOpen, setFiltersOpen] = useState(false);

  // URL is the single source of truth → filtered pages are shareable/bookmarkable.
  const filters: ProductFilters = useMemo(() => {
    const sort = params.get('sort') as ProductSort | null;
    const conditions = params
      .getAll('condition')
      .filter((c): c is ProductCondition => (PRODUCT_CONDITIONS as readonly string[]).includes(c));
    return {
      q: params.get('q') ?? undefined,
      category: params.get('category') ?? undefined,
      minPrice: params.get('minPrice') ? Number(params.get('minPrice')) : undefined,
      maxPrice: params.get('maxPrice') ? Number(params.get('maxPrice')) : undefined,
      condition: conditions.length ? conditions : undefined,
      minRating: params.get('minRating') ? Number(params.get('minRating')) : undefined,
      inStock: params.get('inStock') === 'true' ? 'true' : undefined,
      sort: sort && PRODUCT_SORTS.includes(sort) ? sort : 'newest',
      page: Math.max(1, Number(params.get('page')) || 1),
      pageSize: 12,
    };
  }, [params]);

  // Debounced in-page search: one request after the user pauses typing.
  const [searchInput, setSearchInput] = useSearchParamInput('q', 400);

  const query = useQuery({
    queryKey: qk.products(filters),
    queryFn: ({ signal }) => catalogService.list(filters, signal),
    placeholderData: keepPreviousData,
  });

  const activeCategory = categories.data?.find((c) => c.slug === filters.category);
  usePageMeta({
    title: filters.q
      ? `Search: ${filters.q}`
      : activeCategory
        ? activeCategory.name
        : 'Marketplace',
    description:
      activeCategory?.description ??
      'Browse, search and filter products from local sellers on MarketHub.',
  });

  const update = (patch: Record<string, string | string[] | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      next.delete(k);
      if (Array.isArray(v)) v.forEach((x) => next.append(k, x));
      else if (v !== undefined && v !== '') next.set(k, v);
    }
    if (!('page' in patch)) next.delete('page');
    setParams(next);
  };

  const filterValues: FilterValues = {
    category: filters.category,
    minPrice: params.get('minPrice') ?? undefined,
    maxPrice: params.get('maxPrice') ?? undefined,
    condition: filters.condition ?? [],
    minRating: params.get('minRating') ?? undefined,
    inStock: filters.inStock === 'true',
  };

  const onFilterChange = (patch: Partial<FilterValues>) =>
    update({
      ...('category' in patch && { category: patch.category }),
      ...('minPrice' in patch && { minPrice: patch.minPrice }),
      ...('maxPrice' in patch && { maxPrice: patch.maxPrice }),
      ...('condition' in patch && { condition: patch.condition }),
      ...('minRating' in patch && { minRating: patch.minRating }),
      ...('inStock' in patch && { inStock: patch.inStock ? 'true' : undefined }),
    });

  const resetFilters = () => {
    const next = new URLSearchParams();
    if (params.get('q')) next.set('q', params.get('q')!);
    if (params.get('sort')) next.set('sort', params.get('sort')!);
    setParams(next);
  };

  const activeCount = FILTER_KEYS.reduce(
    (n, k) => n + (k === 'condition' ? params.getAll(k).length : params.get(k) ? 1 : 0),
    0,
  );
  const data = query.data;

  const chips: { label: string; clear: () => void }[] = [];
  if (activeCategory)
    chips.push({ label: activeCategory.name, clear: () => update({ category: undefined }) });
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined)
    chips.push({
      label: `ج.م${filters.minPrice ?? 0} – ${filters.maxPrice !== undefined ? `ج.م${filters.maxPrice}` : 'any'}`,
      clear: () => update({ minPrice: undefined, maxPrice: undefined }),
    });
  (filters.condition ?? []).forEach((c) =>
    chips.push({
      label: c.replace('_', ' ').toLowerCase(),
      clear: () => update({ condition: filterValues.condition.filter((x) => x !== c) }),
    }),
  );
  if (filters.minRating)
    chips.push({
      label: `${filters.minRating}★ & up`,
      clear: () => update({ minRating: undefined }),
    });
  if (filters.inStock)
    chips.push({ label: 'In stock', clear: () => update({ inStock: undefined }) });

  return (
    <div className="container-app py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold sm:text-3xl">
          {activeCategory ? activeCategory.name : 'Marketplace'}
        </h1>
        <p className="text-muted mt-1 text-sm">
          {activeCategory?.description ?? 'Discover new and pre-loved products from local sellers.'}
        </p>
      </div>

      <div className="lg:grid lg:grid-cols-[240px_1fr] lg:gap-10">
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-24">
            <FilterPanel
              values={filterValues}
              categories={categories.data}
              onChange={onFilterChange}
              onReset={resetFilters}
            />
          </div>
        </aside>

        <div className="min-w-0">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1">
              <label htmlFor="market-search" className="sr-only">
                Search in marketplace
              </label>
              <Input
                id="market-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by title, description, category or store"
                leftIcon={<Search className="size-4" />}
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="lg:hidden"
                onClick={() => setFiltersOpen(true)}
                leftIcon={<SlidersHorizontal className="size-4" />}
              >
                Filters {activeCount > 0 && <Badge tone="primary">{activeCount}</Badge>}
              </Button>
              <div className="flex-1 sm:w-52 sm:flex-none">
                <label htmlFor="sort" className="sr-only">
                  Sort products
                </label>
                <Select
                  id="sort"
                  value={filters.sort}
                  onChange={(e) => update({ sort: e.target.value })}
                >
                  {PRODUCT_SORTS.map((s) => (
                    <option key={s} value={s}>
                      {PRODUCT_SORT_LABELS[s]}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>

          <div className="mb-5 flex min-h-7 flex-wrap items-center gap-2">
            <p className="text-muted mr-2 text-sm" aria-live="polite">
              {data
                ? `${data.meta.total.toLocaleString()} ${data.meta.total === 1 ? 'result' : 'results'}`
                : 'Searching…'}
              {filters.q && (
                <>
                  {' '}
                  for “<span className="text-text font-medium">{filters.q}</span>”
                </>
              )}
            </p>
            {chips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={chip.clear}
                className="border-border bg-surface hover:bg-surface-2 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium capitalize"
                aria-label={`Remove filter ${chip.label}`}
              >
                {chip.label} <X className="size-3" aria-hidden="true" />
              </button>
            ))}
          </div>

          {query.isError ? (
            <ErrorState error={query.error} onRetry={() => query.refetch()} />
          ) : !data ? (
            <ProductGridSkeleton count={12} className="lg:grid-cols-3 xl:grid-cols-4" />
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={<PackageSearch />}
              title="No products found."
              description="Try changing your filters or searching for something else."
              action={
                activeCount > 0 || filters.q ? (
                  <Button variant="outline" onClick={() => setParams(new URLSearchParams())}>
                    Clear search and filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div
              className={query.isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}
            >
              <ProductGrid products={data.items} className="lg:grid-cols-3 xl:grid-cols-4" />
              <Pagination
                className="mt-10"
                meta={data.meta}
                onPageChange={(page) => {
                  update({ page: String(page) });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          )}
        </div>
      </div>

      <Modal
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={
          <Button onClick={() => setFiltersOpen(false)} className="w-full">
            Show {data?.meta.total ?? ''} results
          </Button>
        }
      >
        <FilterPanel
          values={filterValues}
          categories={categories.data}
          onChange={onFilterChange}
          onReset={resetFilters}
        />
      </Modal>
    </div>
  );
}

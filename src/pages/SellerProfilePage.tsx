import { useState } from 'react';
import { useParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CalendarDays, MapPin, Package, Store } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { formatMonthYear } from '@/lib/format';
import { qk } from '@/lib/queryClient';
import { usePageMeta } from '@/lib/seo';
import { catalogService } from '@/services/catalog';
import {
  Avatar,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Pagination,
  RatingSummary,
  Skeleton,
} from '@/components/ui';
import { ProductGrid, ProductGridSkeleton } from '@/components/product/ProductGrid';
import { ReviewItem } from '@/features/reviews/ReviewList';

export default function SellerProfilePage() {
  const { id = '' } = useParams();
  const [page, setPage] = useState(1);
  const [reviewPage, setReviewPage] = useState(1);
  const seller = useQuery({ queryKey: qk.seller(id), queryFn: () => catalogService.seller(id) });
  const products = useQuery({
    queryKey: qk.products({ seller: id, page }),
    queryFn: () => catalogService.list({ seller: id, page, pageSize: 8, sort: 'newest' }),
    enabled: seller.isSuccess,
    placeholderData: keepPreviousData,
  });
  const reviews = useQuery({
    queryKey: qk.sellerReviews(id, reviewPage),
    queryFn: () => catalogService.sellerReviews(id, reviewPage),
    enabled: seller.isSuccess,
    placeholderData: keepPreviousData,
  });

  const s = seller.data;
  usePageMeta({
    title: s?.storeName ?? 'Seller',
    description: s?.bio ?? `Shop products from ${s?.storeName ?? 'this seller'} on MarketHub.`,
  });

  if (seller.isError) {
    if (seller.error instanceof ApiError && [400, 404].includes(seller.error.status)) {
      return (
        <div className="container-app py-16">
          <EmptyState
            icon={<Store />}
            title="Seller not found."
            description="This store may have closed or the link is incorrect."
            action={<ButtonLink to="/marketplace">Browse the marketplace</ButtonLink>}
          />
        </div>
      );
    }
    return (
      <div className="container-app py-16">
        <ErrorState error={seller.error} onRetry={() => seller.refetch()} />
      </div>
    );
  }

  return (
    <div className="container-app py-8">
      <Card className="overflow-hidden">
        <div
          className="from-primary-soft to-surface-2 h-24 bg-gradient-to-r sm:h-32"
          aria-hidden="true"
        />
        <div className="px-5 pb-6 sm:px-8">
          {s ? (
            <div className="-mt-10 flex flex-col gap-5 sm:-mt-12 sm:flex-row sm:items-end">
              <Avatar
                name={s.storeName}
                src={s.avatarUrl}
                size="xl"
                className="ring-surface ring-4"
              />
              <div className="flex-1">
                <h1 className="text-2xl font-semibold">{s.storeName}</h1>
                <div className="text-muted mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                  <RatingSummary average={s.rating.average} count={s.rating.count} />
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="size-4" aria-hidden="true" /> {s.productCount} active
                    listings
                  </span>
                  {s.location && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="size-4" aria-hidden="true" /> {s.location}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="size-4" aria-hidden="true" /> Joined{' '}
                    {formatMonthYear(s.joinedAt)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="-mt-10 flex items-end gap-5">
              <Skeleton className="size-24 rounded-full" />
              <Skeleton className="h-8 w-60" />
            </div>
          )}
          {s?.bio && <p className="text-muted mt-5 max-w-3xl text-sm leading-relaxed">{s.bio}</p>}
        </div>
      </Card>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_340px]">
        <section aria-labelledby="listings">
          <h2 id="listings" className="mb-5 text-lg font-semibold">
            Listings
          </h2>
          {!products.data ? (
            <ProductGridSkeleton count={6} className="lg:grid-cols-3" />
          ) : products.data.items.length === 0 ? (
            <EmptyState
              icon={<Package />}
              title="No active listings"
              description="This seller has nothing for sale right now."
            />
          ) : (
            <>
              <ProductGrid products={products.data.items} className="lg:grid-cols-3" />
              <Pagination className="mt-8" meta={products.data.meta} onPageChange={setPage} />
            </>
          )}
        </section>
        <section aria-labelledby="seller-reviews">
          <h2 id="seller-reviews" className="mb-5 text-lg font-semibold">
            Reviews
          </h2>
          <Card className="p-5">
            {!reviews.data ? (
              <div className="space-y-3">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            ) : reviews.data.items.length === 0 ? (
              <p className="text-muted text-sm">No reviews yet.</p>
            ) : (
              <>
                <ul className="divide-border divide-y">
                  {reviews.data.items.map((r) => (
                    <ReviewItem key={r.id} review={r} showProduct />
                  ))}
                </ul>
                <Pagination
                  className="mt-4"
                  meta={reviews.data.meta}
                  onPageChange={setReviewPage}
                />
              </>
            )}
          </Card>
        </section>
      </div>
    </div>
  );
}

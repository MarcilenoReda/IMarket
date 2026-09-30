import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  ChevronRight,
  MapPin,
  MessageCircle,
  Pencil,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
} from 'lucide-react';
import { SHIPPING } from '@shared/constants';
import { ApiError } from '@/lib/api';
import { formatDate, formatMonthYear, formatPrice } from '@/lib/format';
import { qk } from '@/lib/queryClient';
import { usePageMeta } from '@/lib/seo';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAddToCart } from '@/hooks/useCart';
import { catalogService } from '@/services/catalog';
import {
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Pagination,
  QuantityStepper,
  RatingSummary,
  Skeleton,
} from '@/components/ui';
import { ConditionBadge, StockBadge } from '@/components/product/ProductBadges';
import { FavoriteButton } from '@/components/product/FavoriteButton';
import { ProductGrid, ProductGridSkeleton } from '@/components/product/ProductGrid';
import { ProductImageGallery } from '@/components/product/ProductImageGallery';
import { ContactSellerDialog } from '@/features/messages/ContactSellerDialog';
import { RatingDistribution, ReviewItem } from '@/features/reviews/ReviewList';

function DetailSkeleton() {
  return (
    <div className="container-app py-8" role="status" aria-label="Loading product">
      <Skeleton className="h-4 w-60" />
      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        <Skeleton className="aspect-square rounded-2xl" />
        <div className="space-y-4">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-4/5" />
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      </div>
    </div>
  );
}

function ProductError({ error, retry }: { error: unknown; retry: () => void }) {
  if (error instanceof ApiError && [400, 404, 410].includes(error.status)) {
    const removed = error.code === 'PRODUCT_REMOVED';
    const invalid = error.status === 400;
    return (
      <div className="container-app py-16">
        <EmptyState
          icon={<ShoppingBag />}
          title={
            invalid
              ? 'This product link is invalid.'
              : removed
                ? 'This listing has been removed.'
                : 'Product not found.'
          }
          description={
            invalid
              ? 'Check the URL and try again.'
              : removed
                ? 'The seller removed this item. Similar products may still be available.'
                : 'It may have been deleted, or the link is incorrect.'
          }
          action={<ButtonLink to="/marketplace">Browse the marketplace</ButtonLink>}
        />
      </div>
    );
  }
  return (
    <div className="container-app py-16">
      <ErrorState error={error} onRetry={retry} />
    </div>
  );
}

export default function ProductDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const [qty, setQty] = useState(1);
  const [contactOpen, setContactOpen] = useState(false);
  const [reviewPage, setReviewPage] = useState(1);
  const addToCart = useAddToCart();

  const product = useQuery({
    queryKey: [...qk.product(id), user?.id ?? 'anon'],
    queryFn: () => catalogService.detail(id),
  });
  const related = useQuery({
    queryKey: qk.related(id),
    queryFn: () => catalogService.related(id),
    enabled: product.isSuccess,
  });
  const reviews = useQuery({
    queryKey: qk.productReviews(id, reviewPage),
    queryFn: () => catalogService.reviews(id, reviewPage),
    enabled: product.isSuccess,
    placeholderData: keepPreviousData,
  });

  const p = product.data;
  usePageMeta({
    title: p ? p.title : 'Product',
    description: p ? `${formatPrice(p.price)} · ${p.description.slice(0, 150)}` : undefined,
    image: p?.images[0]?.url,
  });

  if (product.isLoading) return <DetailSkeleton />;
  if (product.isError || !p)
    return <ProductError error={product.error} retry={() => product.refetch()} />;

  const isOwner = user?.sellerProfile?.id === p.seller.id;
  const maxQty = Math.min(p.quantity, 99);
  const canBuy = p.isAvailable && !isOwner;

  return (
    <div className="container-app py-6 sm:py-8">
      <nav aria-label="Breadcrumb" className="text-muted mb-6 text-sm">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link to="/marketplace" className="hover:text-text">
              Marketplace
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRight className="size-3.5" />
          </li>
          <li>
            <Link to={`/marketplace?category=${p.category.slug}`} className="hover:text-text">
              {p.category.name}
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRight className="size-3.5" />
          </li>
          <li aria-current="page" className="text-text max-w-[16rem] truncate">
            {p.title}
          </li>
        </ol>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <ProductImageGallery images={p.images} title={p.title} />

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <ConditionBadge condition={p.condition} />
            <StockBadge quantity={p.quantity} isActive={p.isActive} />
            {!p.isActive && isOwner && <Badge tone="warning">Hidden from buyers</Badge>}
          </div>
          <h1 className="mt-3 text-2xl font-semibold sm:text-3xl">{p.title}</h1>
          <div className="text-muted mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <RatingSummary average={p.rating.average} count={p.rating.count} />
            {p.soldCount > 0 && <span>{p.soldCount} sold</span>}
            {p.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" aria-hidden="true" /> {p.location}
              </span>
            )}
          </div>
          <p className="font-display tabular mt-5 text-3xl font-semibold">{formatPrice(p.price)}</p>

          <Card className="mt-6 p-5">
            {isOwner ? (
              <div className="space-y-3">
                <p className="text-muted text-sm">This is your listing. {p.quantity} in stock.</p>
                <ButtonLink to={`/seller/products/${p.id}/edit`} className="w-full">
                  <Pencil className="size-4" /> Edit listing
                </ButtonLink>
              </div>
            ) : canBuy ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm font-medium" id="qty-label">
                    Quantity
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-muted text-xs">{p.quantity} available</span>
                    <QuantityStepper value={qty} max={maxQty} onChange={setQty} label="Quantity" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="lg"
                    variant="outline"
                    className="flex-1"
                    onClick={() => addToCart.add(p.id, qty)}
                    loading={addToCart.isPending && !addToCart.variables?.buyNow}
                    leftIcon={<ShoppingBag className="size-4" />}
                  >
                    Add to cart
                  </Button>
                  <FavoriteButton productId={p.id} variant="inline" />
                </div>
                <Button
                  size="lg"
                  className="w-full"
                  onClick={() => addToCart.add(p.id, qty, true)}
                  loading={addToCart.isPending && addToCart.variables?.buyNow}
                >
                  Buy now
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm font-medium">
                  {p.isActive
                    ? 'This item is currently out of stock.'
                    : 'This listing is not available right now.'}
                </p>
                <p className="text-muted text-sm">
                  Save it to your favorites and check back later, or message the seller.
                </p>
                <FavoriteButton productId={p.id} variant="inline" />
              </div>
            )}
            <ul className="border-border text-muted mt-5 space-y-2 border-t pt-4 text-sm">
              <li className="flex items-center gap-2">
                <Truck className="size-4 shrink-0" aria-hidden="true" /> ₱
                {SHIPPING.flatFeePerSeller} shipping · free on orders from this seller over ₱
                {SHIPPING.freeShippingThreshold.toLocaleString()}
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="size-4 shrink-0" aria-hidden="true" /> Orders are tracked
                end-to-end on MarketHub
              </li>
            </ul>
          </Card>

          <Card className="mt-4 p-5">
            <div className="flex items-center gap-3">
              <Avatar name={p.seller.storeName} src={p.seller.avatarUrl} size="md" />
              <div className="min-w-0 flex-1">
                <Link to={`/sellers/${p.seller.id}`} className="font-semibold hover:underline">
                  {p.seller.storeName}
                </Link>
                <div className="text-muted mt-0.5 flex flex-wrap items-center gap-x-3 text-xs">
                  <RatingSummary
                    average={p.seller.rating.average}
                    count={p.seller.rating.count}
                    className="text-xs"
                  />
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="size-3" aria-hidden="true" /> Joined{' '}
                    {formatMonthYear(p.seller.joinedAt)}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <ButtonLink
                to={`/sellers/${p.seller.id}`}
                variant="outline"
                size="sm"
                className="flex-1"
              >
                <Store className="size-4" /> Visit store
              </ButtonLink>
              {!isOwner && (
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  leftIcon={<MessageCircle className="size-4" />}
                  onClick={() => (user ? setContactOpen(true) : addToCart.add(p.id))}
                >
                  Message seller
                </Button>
              )}
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="desc-heading">
          <h2 id="desc-heading" className="text-lg font-semibold">
            Description
          </h2>
          {/* Rendered as text (React escapes it) — user content is never injected as HTML. */}
          <p className="text-text mt-3 leading-relaxed whitespace-pre-line">{p.description}</p>
          <dl className="border-border bg-surface mt-6 grid grid-cols-2 gap-4 rounded-xl border p-5 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-muted">Category</dt>
              <dd className="mt-0.5 font-medium">{p.category.name}</dd>
            </div>
            <div>
              <dt className="text-muted">Condition</dt>
              <dd className="mt-0.5 font-medium">
                <ConditionBadge condition={p.condition} />
              </dd>
            </div>
            <div>
              <dt className="text-muted">Available</dt>
              <dd className="tabular mt-0.5 font-medium">{p.quantity}</dd>
            </div>
            <div>
              <dt className="text-muted">Listed</dt>
              <dd className="mt-0.5 font-medium">{formatDate(p.createdAt)}</dd>
            </div>
          </dl>
          {p.tags.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Tags">
              {p.tags.map((t) => (
                <li key={t}>
                  <Link
                    to={`/marketplace?q=${encodeURIComponent(t)}`}
                    className="bg-surface-2 text-muted hover:text-text rounded-full px-3 py-1 text-xs font-medium"
                  >
                    #{t}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="reviews-heading">
          <h2 id="reviews-heading" className="text-lg font-semibold">
            Reviews
          </h2>
          <Card className="mt-3 p-5">
            {reviews.data ? (
              <>
                <RatingDistribution
                  average={p.rating.average}
                  count={p.rating.count}
                  distribution={reviews.data.distribution}
                />
                {reviews.data.items.length === 0 ? (
                  <p className="border-border text-muted mt-5 border-t pt-5 text-sm">
                    No reviews yet. Only buyers who received this item can review it.
                  </p>
                ) : (
                  <ul className="divide-border border-border mt-5 divide-y border-t pt-5">
                    {reviews.data.items.map((r) => (
                      <ReviewItem key={r.id} review={r} />
                    ))}
                  </ul>
                )}
                <Pagination
                  className="mt-4"
                  meta={reviews.data.meta}
                  onPageChange={setReviewPage}
                />
              </>
            ) : reviews.isError ? (
              <ErrorState error={reviews.error} onRetry={() => reviews.refetch()} />
            ) : (
              <div className="space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            )}
          </Card>
        </section>
      </div>

      <section className="mt-16" aria-labelledby="related-heading">
        <h2 id="related-heading" className="mb-6 text-xl font-semibold">
          You might also like
        </h2>
        {related.data ? (
          related.data.length ? (
            <ProductGrid products={related.data} priorityCount={0} />
          ) : (
            <p className="text-muted text-sm">No related products yet.</p>
          )
        ) : (
          <ProductGridSkeleton count={4} />
        )}
      </section>

      {user && !isOwner && (
        <ContactSellerDialog
          open={contactOpen}
          onClose={() => setContactOpen(false)}
          productId={p.id}
          storeName={p.seller.storeName}
          productTitle={p.title}
        />
      )}
    </div>
  );
}

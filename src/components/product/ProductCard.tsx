import { memo } from 'react';
import { Link } from 'react-router';
import { ImageOff, MapPin } from 'lucide-react';
import type { ProductCardDTO } from '@shared/types';
import { CONDITION_LABELS } from '@shared/constants';
import { formatPrice } from '@/lib/format';
import { RatingSummary, Skeleton } from '@/components/ui';
import { FavoriteButton } from './FavoriteButton';

export const ProductCard = memo(function ProductCard({
  product,
  priority,
}: {
  product: ProductCardDTO;
  priority?: boolean;
}) {
  const soldOut = product.quantity === 0;
  return (
    <article className="group relative flex flex-col transition-transform duration-300 ease-out hover:-translate-y-1">
      <div className="border-border bg-surface-2 relative aspect-square overflow-hidden rounded-2xl border shadow-sm transition-[box-shadow,border-color] duration-300 group-hover:border-border-strong group-hover:shadow-md">
        {product.image ? (
          <img
            src={product.image.url}
            alt={product.image.alt ?? product.title}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            width={600}
            height={600}
            className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
          />
        ) : (
          <div className="text-faint flex size-full items-center justify-center">
            <ImageOff className="size-8" aria-hidden="true" />
          </div>
        )}
        {soldOut && (
          <span className="bg-text/90 text-bg absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm">
            Sold out
          </span>
        )}
        <FavoriteButton productId={product.id} className="absolute top-3 right-3" />
      </div>
      <div className="mt-3 flex flex-1 flex-col gap-1 px-0.5">
        <div className="text-muted flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.08em]">
          <span>{product.category.name}</span>
          <span aria-hidden="true">·</span>
          <span>{CONDITION_LABELS[product.condition]}</span>
        </div>
        <h3 className="text-text line-clamp-2 text-[15px] leading-snug font-medium">
          <Link
            to={`/products/${product.id}`}
            className="after:absolute after:inset-0 focus-visible:outline-none"
          >
            {product.title}
          </Link>
        </h3>
        <p className="font-display tabular text-lg font-semibold tracking-tight">{formatPrice(product.price)}</p>
        <div className="text-muted mt-auto flex items-center justify-between gap-2 pt-1 text-xs">
          <RatingSummary
            average={product.rating.average}
            count={product.rating.count}
            compact
            className="text-xs"
          />
          {product.location && (
            <span className="inline-flex min-w-0 items-center gap-1 truncate">
              <MapPin className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{product.location}</span>
            </span>
          )}
        </div>
      </div>
    </article>
  );
});

export function ProductCardSkeleton() {
  return (
    <div aria-hidden="true">
      <Skeleton className="aspect-square w-full rounded-xl" />
      <Skeleton className="mt-3 h-3 w-24" />
      <Skeleton className="mt-2 h-4 w-full" />
      <Skeleton className="mt-2 h-5 w-20" />
    </div>
  );
}

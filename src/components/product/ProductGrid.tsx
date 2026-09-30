import type { ProductCardDTO } from '@shared/types';
import { cn } from '@/lib/cn';
import { ProductCard, ProductCardSkeleton } from './ProductCard';

const gridClass = 'grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4';

export function ProductGrid({
  products,
  className,
  priorityCount = 4,
}: {
  products: ProductCardDTO[];
  className?: string;
  priorityCount?: number;
}) {
  return (
    <ul className={cn(gridClass, className)}>
      {products.map((p, i) => (
        <li key={p.id} className="flex">
          <div className="w-full">
            <ProductCard product={p} priority={i < priorityCount} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({
  count = 8,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div role="status" aria-label="Loading products" className={cn(gridClass, className)}>
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

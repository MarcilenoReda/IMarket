import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { qk } from '@/lib/queryClient';
import { usePageMeta } from '@/lib/seo';
import { favoriteService } from '@/services/shop';
import { ButtonLink, EmptyState, ErrorState, Pagination } from '@/components/ui';
import { ProductGrid, ProductGridSkeleton } from '@/components/product/ProductGrid';

export function FavoritesView() {
  const [page, setPage] = useState(1);
  const favs = useQuery({
    queryKey: qk.favorites(page),
    queryFn: () => favoriteService.list(page),
    placeholderData: keepPreviousData,
  });
  if (favs.isError) return <ErrorState error={favs.error} onRetry={() => favs.refetch()} />;
  if (!favs.data) return <ProductGridSkeleton count={8} />;
  if (favs.data.items.length === 0)
    return (
      <EmptyState
        icon={<Heart />}
        title="No favorites yet"
        description="Tap the heart on any product to save it for later."
        action={<ButtonLink to="/marketplace">Explore products</ButtonLink>}
      />
    );
  return (
    <>
      <p className="text-muted mb-5 text-sm">
        {favs.data.meta.total} saved {favs.data.meta.total === 1 ? 'item' : 'items'}
      </p>
      <ProductGrid products={favs.data.items} />
      <Pagination className="mt-8" meta={favs.data.meta} onPageChange={setPage} />
    </>
  );
}

export default function FavoritesPage() {
  usePageMeta({ title: 'Favorites', noIndex: true });
  return (
    <div className="container-app py-8">
      <h1 className="mb-6 text-2xl font-semibold sm:text-3xl">Favorites</h1>
      <FavoritesView />
    </div>
  );
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { errorMessage } from '@/lib/api';
import { qk } from '@/lib/queryClient';
import { useAuth } from '@/features/auth/AuthProvider';
import { useToast } from '@/components/ui';
import { favoriteService } from '@/services/shop';

/** Set of favourited product ids — one small request powers every heart icon. */
export function useFavoriteIds() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: qk.favoriteIds,
    queryFn: favoriteService.ids,
    enabled: Boolean(user),
    staleTime: 60_000,
  });
  return new Set(q.data ?? []);
}

export function useToggleFavorite() {
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();

  const mutation = useMutation({
    mutationFn: ({ productId, favorited }: { productId: string; favorited: boolean }) =>
      favorited ? favoriteService.remove(productId) : favoriteService.add(productId),
    // Optimistic update so the heart responds instantly.
    onMutate: async ({ productId, favorited }) => {
      await qc.cancelQueries({ queryKey: qk.favoriteIds });
      const prev = qc.getQueryData<string[]>(qk.favoriteIds);
      qc.setQueryData<string[]>(qk.favoriteIds, (ids = []) =>
        favorited ? ids.filter((i) => i !== productId) : [...ids, productId],
      );
      return { prev };
    },
    onError: (err, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.favoriteIds, ctx.prev);
      toast.error('Favorites not updated', errorMessage(err));
    },
    onSuccess: (_d, { favorited }) => {
      toast.success(favorited ? 'Removed from favorites' : 'Saved to favorites');
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['favorites'] });
      void qc.invalidateQueries({ queryKey: ['products', 'detail'] });
    },
  });

  return (productId: string, favorited: boolean) => {
    if (!user) {
      navigate(
        `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`,
      );
      return;
    }
    mutation.mutate({ productId, favorited });
  };
}

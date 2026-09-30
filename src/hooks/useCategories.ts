import { useQuery } from '@tanstack/react-query';
import { qk } from '@/lib/queryClient';
import { catalogService } from '@/services/catalog';

/** Categories come from PostgreSQL via the API — never hardcoded in the UI. */
export function useCategories() {
  return useQuery({
    queryKey: qk.categories,
    queryFn: catalogService.categories,
    staleTime: 10 * 60_000,
  });
}

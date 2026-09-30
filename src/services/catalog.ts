import { api } from '@/lib/api';
import type {
  CategoryDTO,
  ProductCardDTO,
  ProductDetailDTO,
  ReviewDTO,
  SellerProfileDTO,
} from '@shared/types';
import type { ProductCondition, ProductSort } from '@shared/constants';

export interface ProductFilters {
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  condition?: ProductCondition[];
  minRating?: number;
  inStock?: 'true' | 'false';
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
  seller?: string;
}

export interface HomeFeed {
  featured: ProductCardDTO[];
  recent: ProductCardDTO[];
  recommended: ProductCardDTO[];
  personalised: boolean;
}

export const catalogService = {
  categories: () => api.get<CategoryDTO[]>('/categories'),
  home: () => api.get<HomeFeed>('/products/home'),
  list: (filters: ProductFilters, signal?: AbortSignal) =>
    api.page<ProductCardDTO>('/products', { ...filters }, signal),
  detail: (id: string) => api.get<ProductDetailDTO>(`/products/${id}`),
  related: (id: string) => api.get<ProductCardDTO[]>(`/products/${id}/related`),
  reviews: (id: string, page = 1) =>
    api.page<ReviewDTO>(`/products/${id}/reviews`, { page, pageSize: 5 }).then((r) => ({
      ...r,
      distribution: (r.extra.distribution ?? []) as { rating: number; count: number }[],
    })),
  seller: (id: string) => api.get<SellerProfileDTO>(`/sellers/${id}`),
  sellerReviews: (id: string, page = 1) =>
    api.page<ReviewDTO>(`/sellers/${id}/reviews`, { page, pageSize: 6 }),
};

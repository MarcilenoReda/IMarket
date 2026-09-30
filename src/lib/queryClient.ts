import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: (count, err) => {
        // Never retry client errors (4xx); retry network/5xx twice.
        if (err instanceof ApiError && err.status >= 400 && err.status < 500) return false;
        return count < 2;
      },
    },
    mutations: { retry: false },
  },
});

/** Central query keys so invalidation stays consistent. */
export const qk = {
  me: ['auth', 'me'] as const,
  categories: ['categories'] as const,
  home: ['products', 'home'] as const,
  products: (params: object) => ['products', 'list', params] as const,
  product: (id: string) => ['products', 'detail', id] as const,
  related: (id: string) => ['products', 'related', id] as const,
  productReviews: (id: string, page: number) => ['products', 'reviews', id, page] as const,
  seller: (id: string) => ['sellers', id] as const,
  sellerReviews: (id: string, page: number) => ['sellers', id, 'reviews', page] as const,
  cart: ['cart'] as const,
  favorites: (page: number) => ['favorites', 'list', page] as const,
  favoriteIds: ['favorites', 'ids'] as const,
  addresses: ['addresses'] as const,
  orders: (params: object) => ['orders', 'list', params] as const,
  order: (id: string) => ['orders', 'detail', id] as const,
  sessions: ['auth', 'sessions'] as const,
  sellerStats: (days: number) => ['seller', 'stats', days] as const,
  sellerProducts: (params: object) => ['seller', 'products', params] as const,
  sellerProduct: (id: string) => ['seller', 'products', 'detail', id] as const,
  sellerOrders: (params: object) => ['seller', 'orders', params] as const,
  sellerProfile: ['seller', 'profile'] as const,
  conversations: ['messages', 'list'] as const,
  conversation: (id: string) => ['messages', 'detail', id] as const,
  unread: ['messages', 'unread'] as const,
  uploadConfig: ['uploads', 'config'] as const,
  admin: {
    stats: (days: number) => ['admin', 'stats', days] as const,
    reports: (days: number) => ['admin', 'reports', days] as const,
    users: (params: object) => ['admin', 'users', params] as const,
    user: (id: string) => ['admin', 'users', 'detail', id] as const,
    products: (params: object) => ['admin', 'products', params] as const,
    orders: (params: object) => ['admin', 'orders', params] as const,
    categories: ['admin', 'categories'] as const,
  },
};

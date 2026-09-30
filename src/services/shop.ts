import { api } from '@/lib/api';
import type { AddCartItemInput, CheckoutInput, CreateReviewInput } from '@shared/schemas/commerce';
import type { OrderStatus } from '@shared/constants';
import type {
  CartDTO,
  CheckoutResultDTO,
  OrderDetailDTO,
  OrderSummaryDTO,
  ProductCardDTO,
} from '@shared/types';

export const cartService = {
  get: () => api.get<CartDTO>('/cart'),
  add: (input: AddCartItemInput) => api.post<CartDTO>('/cart/items', input),
  update: (itemId: string, quantity: number) =>
    api.patch<CartDTO>(`/cart/items/${itemId}`, { quantity }),
  remove: (itemId: string) => api.delete<CartDTO>(`/cart/items/${itemId}`),
  clear: () => api.delete<CartDTO>('/cart'),
};

export const favoriteService = {
  ids: () => api.get<string[]>('/favorites/ids'),
  list: (page = 1) => api.page<ProductCardDTO>('/favorites', { page, pageSize: 12 }),
  add: (productId: string) => api.post('/favorites', { productId }),
  remove: (productId: string) => api.delete(`/favorites/${productId}`),
};

export interface OrderListParams {
  page?: number;
  status?: OrderStatus;
  q?: string;
}

export const orderService = {
  checkout: (input: CheckoutInput) => api.post<CheckoutResultDTO>('/orders', input),
  list: (params: OrderListParams) =>
    api.page<OrderSummaryDTO>('/orders', { pageSize: 10, ...params }),
  detail: (id: string) => api.get<OrderDetailDTO>(`/orders/${id}`),
  cancel: (id: string) => api.post<OrderDetailDTO>(`/orders/${id}/cancel`),
  review: (input: CreateReviewInput) => api.post<{ id: string }>('/reviews', input),
};

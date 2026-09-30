import { api } from '@/lib/api';
import type { OrderStatus } from '@shared/constants';
import type { BecomeSellerInput } from '@shared/schemas/user';
import type {
  CreateProductInput,
  SellerProductQuery,
  UpdateProductInput,
} from '@shared/schemas/product';
import type {
  OrderDetailDTO,
  OrderSummaryDTO,
  SellerProductDTO,
  SellerProfileDTO,
  SellerStatsDTO,
} from '@shared/types';

export const sellerService = {
  stats: (days = 30) => api.get<SellerStatsDTO>('/seller/stats', { days }),
  profile: () => api.get<SellerProfileDTO>('/seller/profile'),
  updateProfile: (input: BecomeSellerInput) =>
    api.patch<SellerProfileDTO>('/seller/profile', input),
  products: (q: Partial<SellerProductQuery>) => api.page<SellerProductDTO>('/seller/products', q),
  product: (id: string) => api.get<SellerProductDTO>(`/seller/products/${id}`),
  create: (input: CreateProductInput) => api.post<SellerProductDTO>('/products', input),
  update: (id: string, input: UpdateProductInput) =>
    api.patch<SellerProductDTO>(`/products/${id}`, input),
  setInventory: (id: string, quantity: number) =>
    api.patch<SellerProductDTO>(`/products/${id}/inventory`, { quantity }),
  setActive: (id: string, isActive: boolean) =>
    api.patch<SellerProductDTO>(`/products/${id}/status`, { isActive }),
  remove: (id: string) => api.delete(`/products/${id}`),
  orders: (params: { page?: number; status?: OrderStatus; q?: string }) =>
    api.page<OrderSummaryDTO>('/seller/orders', { pageSize: 10, ...params }),
  updateOrderStatus: (id: string, status: OrderStatus, note?: string) =>
    api.patch<OrderDetailDTO>(`/seller/orders/${id}/status`, { status, note }),
};

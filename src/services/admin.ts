import { api } from '@/lib/api';
import type { OrderStatus, Role, UserStatus } from '@shared/constants';
import type { CategoryInput } from '@shared/schemas/admin';
import type {
  AdminProductDTO,
  AdminStatsDTO,
  AdminUserDTO,
  CategoryDTO,
  OrderDetailDTO,
  OrderSummaryDTO,
  TimePoint,
} from '@shared/types';

export interface AdminUserDetail extends AdminUserDTO {
  bio: string | null;
  addresses: { id: string; label: string; city: string; province: string }[];
  counts: { orders: number; reviews: number; favorites: number; sessions: number };
}

export interface AdminReports {
  days: number;
  revenueByCategory: { name: string; revenue: number; units: number }[];
  topSellers: { id: string; storeName: string; revenue: number; orders: number }[];
  revenueSeries: TimePoint[];
}

export const adminService = {
  stats: (days = 30) => api.get<AdminStatsDTO>('/admin/stats', { days }),
  reports: (days = 30) => api.get<AdminReports>('/admin/reports', { days }),
  users: (params: { page?: number; q?: string; role?: Role; status?: UserStatus }) =>
    api.page<AdminUserDTO>('/admin/users', { pageSize: 15, ...params }),
  user: (id: string) => api.get<AdminUserDetail>(`/admin/users/${id}`),
  setUserStatus: (id: string, status: UserStatus) =>
    api.patch<AdminUserDetail>(`/admin/users/${id}/status`, { status }),
  promote: (id: string) => api.post<AdminUserDetail>(`/admin/users/${id}/promote-seller`),
  products: (params: { page?: number; q?: string; status?: string }) =>
    api.page<AdminProductDTO>('/admin/products', { pageSize: 15, ...params }),
  moderateProduct: (id: string, isActive: boolean) =>
    api.patch<AdminProductDTO>(`/admin/products/${id}/status`, { isActive }),
  orders: (params: { page?: number; q?: string; status?: OrderStatus }) =>
    api.page<OrderSummaryDTO>('/admin/orders', { pageSize: 15, ...params }),
  updateOrderStatus: (id: string, status: OrderStatus) =>
    api.patch<OrderDetailDTO>(`/admin/orders/${id}/status`, { status }),
  categories: () => api.get<CategoryDTO[]>('/admin/categories'),
  createCategory: (input: CategoryInput) => api.post<CategoryDTO>('/admin/categories', input),
  updateCategory: (id: string, input: CategoryInput) =>
    api.patch<CategoryDTO>(`/admin/categories/${id}`, input),
  deleteCategory: (id: string) => api.delete(`/admin/categories/${id}`),
};

// API response DTOs shared between server serializers and the web client.
import type {
  OrderStatus,
  PaymentMethod,
  ProductCondition,
  Role,
  UserStatus,
} from './constants.js';

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: PageMeta;
}
export interface ApiErrorBody {
  success: false;
  error: { code: string; message: string; details?: Record<string, string[]> };
}
export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  avatarUrl: string | null;
  phone: string | null;
  bio: string | null;
  createdAt: string;
  sellerProfile: { id: string; storeName: string } | null;
}

export interface CategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  sortOrder: number;
  productCount?: number;
}

export interface ProductImageDTO {
  id: string;
  url: string;
  alt: string | null;
  position: number;
  provider: string;
  storageKey: string | null;
}

export interface SellerSummaryDTO {
  id: string;
  storeName: string;
  location: string | null;
  avatarUrl: string | null;
  rating: RatingDTO;
  joinedAt: string;
}

export interface RatingDTO {
  average: number;
  count: number;
}

export interface ProductCardDTO {
  id: string;
  title: string;
  price: number;
  condition: ProductCondition;
  quantity: number;
  isActive: boolean;
  location: string | null;
  image: ProductImageDTO | null;
  category: { id: string; name: string; slug: string };
  seller: { id: string; storeName: string };
  rating: RatingDTO;
  soldCount: number;
  createdAt: string;
}

export interface ProductDetailDTO extends Omit<ProductCardDTO, 'seller'> {
  description: string;
  tags: string[];
  images: ProductImageDTO[];
  seller: SellerSummaryDTO;
  sellerUserId: string;
  isFavorited: boolean;
  isAvailable: boolean;
  updatedAt: string;
}

export interface SellerProductDTO extends ProductCardDTO {
  description: string;
  tags: string[];
  images: ProductImageDTO[];
  categoryId: string;
  updatedAt: string;
}

export interface ReviewDTO {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  user: { id: string; name: string; avatarUrl: string | null };
  product?: { id: string; title: string };
}

export interface SellerProfileDTO extends SellerSummaryDTO {
  bio: string | null;
  productCount: number;
  userName: string;
}

export interface CartItemDTO {
  id: string;
  quantity: number;
  product: ProductCardDTO;
  /** Quantity the buyer can actually purchase right now. */
  availableQuantity: number;
  issue: 'UNAVAILABLE' | 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK' | null;
  lineTotal: number;
}
export interface CartSellerGroupDTO {
  seller: { id: string; storeName: string };
  items: CartItemDTO[];
  subtotal: number;
  shippingFee: number;
}
export interface CartDTO {
  id: string;
  items: CartItemDTO[];
  groups: CartSellerGroupDTO[];
  itemCount: number;
  subtotal: number;
  shippingTotal: number;
  total: number;
  hasIssues: boolean;
}

export interface AddressDTO {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  province: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export interface OrderItemDTO {
  id: string;
  productId: string;
  productTitle: string;
  productImage: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  review: { id: string; rating: number } | null;
}

export interface OrderEventDTO {
  id: string;
  status: OrderStatus;
  note: string | null;
  createdAt: string;
}

export interface OrderSummaryDTO {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  total: number;
  itemCount: number;
  createdAt: string;
  seller: { id: string; storeName: string };
  buyer: { id: string; name: string; email: string };
  previewImages: string[];
}

export interface OrderDetailDTO extends OrderSummaryDTO {
  subtotal: number;
  shippingFee: number;
  note: string | null;
  items: OrderItemDTO[];
  events: OrderEventDTO[];
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    province: string;
    postalCode: string;
    country: string;
  };
  payment: {
    id: string;
    method: PaymentMethod;
    status: string;
    provider: string;
    providerRef: string | null;
  } | null;
  canCancel: boolean;
  allowedTransitions: OrderStatus[];
}

export interface CheckoutResultDTO {
  paymentId: string;
  paymentStatus: string;
  orders: { id: string; orderNumber: string; total: number }[];
}

export interface TimePoint {
  date: string;
  value: number;
}

export interface SellerStatsDTO {
  revenue: number;
  totalOrders: number;
  unitsSold: number;
  productCount: number;
  activeProductCount: number;
  lowStockCount: number;
  pendingOrders: number;
  rating: RatingDTO;
  salesOverTime: TimePoint[];
  ordersOverTime: TimePoint[];
  topProducts: { id: string; title: string; unitsSold: number; revenue: number }[];
  lowStockProducts: { id: string; title: string; quantity: number; image: string | null }[];
  recentOrders: OrderSummaryDTO[];
}

export interface AdminStatsDTO {
  totalUsers: number;
  totalSellers: number;
  totalProducts: number;
  activeProducts: number;
  totalOrders: number;
  revenue: number;
  userGrowth: TimePoint[];
  productGrowth: TimePoint[];
  orderActivity: TimePoint[];
  productsByCategory: { name: string; count: number }[];
  ordersByStatus: { status: OrderStatus; count: number }[];
  recentUsers: AdminUserDTO[];
  recentOrders: OrderSummaryDTO[];
}

export interface AdminUserDTO {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  phone: string | null;
  avatarUrl: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  sellerProfile: { id: string; storeName: string; productCount: number } | null;
  orderCount: number;
}

export interface AdminProductDTO extends ProductCardDTO {
  deletedAt: string | null;
}

export interface ConversationDTO {
  id: string;
  product: { id: string; title: string; image: string | null };
  buyer: { id: string; name: string; avatarUrl: string | null };
  seller: { id: string; storeName: string; userId: string };
  lastMessage: { body: string; createdAt: string; senderId: string } | null;
  unreadCount: number;
  lastMessageAt: string;
}

export interface MessageDTO {
  id: string;
  body: string;
  senderId: string;
  createdAt: string;
  readAt: string | null;
}

export interface UploadResultDTO {
  url: string;
  storageKey: string;
  provider: string;
}

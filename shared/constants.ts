// Values shared by the API (authoritative) and the web client (display only).

export const ROLES = ['USER', 'SELLER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export const USER_STATUSES = ['ACTIVE', 'RESTRICTED', 'SUSPENDED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const PRODUCT_CONDITIONS = ['NEW', 'LIKE_NEW', 'GOOD', 'FAIR'] as const;
export type ProductCondition = (typeof PRODUCT_CONDITIONS)[number];

export const CONDITION_LABELS: Record<ProductCondition, string> = {
  NEW: 'New',
  LIKE_NEW: 'Like new',
  GOOD: 'Good',
  FAIR: 'Fair',
};

export const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Processing',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

/** Allowed forward transitions for sellers fulfilling an order. */
export const SELLER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

/** Buyers may cancel only before fulfilment starts. */
export const BUYER_CANCELLABLE: OrderStatus[] = ['PENDING', 'CONFIRMED'];

export const PAYMENT_METHODS = ['MOCK_CARD', 'CASH_ON_DELIVERY'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  MOCK_CARD: 'Card (simulated — demo only)',
  CASH_ON_DELIVERY: 'Cash on delivery',
};

/** Shipping is charged per seller order (each seller ships separately). */
export const SHIPPING = {
  flatFeePerSeller: 100, // Adjusted for EGP
  freeShippingThreshold: 5000,
  currency: 'EGP',
} as const;

export function shippingFeeFor(sellerSubtotal: number): number {
  return sellerSubtotal >= SHIPPING.freeShippingThreshold ? 0 : SHIPPING.flatFeePerSeller;
}

export const PRODUCT_SORTS = ['newest', 'price_asc', 'price_desc', 'rating', 'popular'] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const PRODUCT_SORT_LABELS: Record<ProductSort, string> = {
  newest: 'Newest',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  rating: 'Top rated',
  popular: 'Most popular',
};

export const LIMITS = {
  maxImagesPerProduct: 8,
  maxTagsPerProduct: 10,
  maxCartQuantityPerItem: 99,
  maxUploadBytes: 4 * 1024 * 1024, // stays under Vercel's 4.5 MB request body limit
  pageSizeDefault: 12,
  pageSizeMax: 48,
  lowStockThreshold: 5,
} as const;

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;

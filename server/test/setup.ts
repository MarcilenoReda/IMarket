import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';

export const prisma = new PrismaClient();

let testDbSetup = false;

export async function setupTestDb() {
  if (testDbSetup) return;

  // Reset the database to a clean state
  await prisma.$executeRaw`TRUNCATE TABLE "RateLimit", "Message", "Conversation", "Review", "OrderItem", "OrderStatusEvent", "Order", "Payment", "CartItem", "Cart", "Favorite", "ProductImage", "Product", "Category", "SellerProfile", "Session", "PasswordResetToken", "User" RESTART IDENTITY CASCADE`;

  testDbSetup = true;
}

export function generateAuthToken(role: 'USER' | 'SELLER' | 'ADMIN' = 'USER') {
  return `test-token-${role.toLowerCase()}-${randomUUID()}`;
}

export function createTestUserData(overrides = {}) {
  return {
    name: 'Test User',
    email: `test-${randomUUID()}@example.com`,
    passwordHash: '$2a$10$dummyhash',
    role: 'USER',
    status: 'ACTIVE',
    ...overrides,
  };
}

export function createTestSellerProfileData(overrides = {}) {
  return {
    storeName: 'Test Store',
    bio: 'Test bio',
    location: 'Test City',
    ...overrides,
  };
}

export function createTestAdminData(overrides = {}) {
  return createTestUserData({ role: 'ADMIN', ...overrides });
}

export function generateOrderNumber() {
  return `ORD-${randomUUID().slice(0, 8).toUpperCase()}`;
}

export async function createTestCategory() {
  return prisma.category.create({
    data: { name: 'Test Category', slug: 'test-category', sortOrder: 1 },
  });
}

export async function createTestProduct(sellerId: string, categoryId: string, overrides = {}) {
  return prisma.product.create({
    data: {
      sellerId,
      title: 'Test Product',
      description: 'Test description',
      price: 1000,
      quantity: 10,
      condition: 'NEW',
      categoryId,
      isActive: true,
      ...overrides,
    },
  });
}

export async function createTestOrder(sellerId: string, buyerId: string, productId: string, createdAt?: Date, overrides = {}) {
  return prisma.order.create({
    data: {
      sellerId,
      buyerId,
      status: 'PENDING',
      total: 1000,
      subtotal: 901,
      shippingFee: 99,
      orderNumber: generateOrderNumber(),
      createdAt: createdAt ?? new Date(),
      shipFullName: 'Test Buyer',
      shipPhone: '+1234567890',
      shipLine1: '123 Test St',
      shipCity: 'Test City',
      shipProvince: 'Test Province',
      shipPostalCode: '12345',
      shipCountry: 'PH',
      items: {
        create: {
          productId,
          productTitle: 'Test Product',
          quantity: 1,
          unitPrice: 1000,
          lineTotal: 1000,
        },
      },
      ...overrides,
    },
    include: { items: true },
  });
}

export async function cleanupTestData() {
  await prisma.$executeRaw`TRUNCATE TABLE "RateLimit", "Message", "Conversation", "Review", "OrderItem", "OrderStatusEvent", "Order", "Payment", "CartItem", "Cart", "Favorite", "ProductImage", "Product", "Category", "SellerProfile", "Session", "PasswordResetToken", "User" RESTART IDENTITY CASCADE`;
  testDbSetup = false;
}

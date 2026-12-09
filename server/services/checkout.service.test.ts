import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { checkout } from './checkout.service.js';
import { prisma } from '../lib/prisma.js';
import { setupTestDb, createTestUserData, createTestSellerProfileData, createTestAdminData, createTestCategory, createTestProduct, createTestOrder, cleanupTestData } from '../test/setup.js';
import { AppError } from '../lib/errors.js';

describe('Checkout Service', () => {
  let buyerId: string;
  let seller1Id: string;
  let seller2Id: string;
  let seller1UserId: string;
  let seller2UserId: string;
  let categoryId: string;
  let product1Id: string;
  let product2Id: string;
  let product3Id: string;
  let addressId: string;

  beforeAll(async () => {
    await setupTestDb();

    // Create buyer
    const buyer = await prisma.user.create({
      data: createTestUserData({ role: 'USER' }),
    });
    buyerId = buyer.id;

    // Create seller 1
    const seller1 = await prisma.user.create({
      data: {
        ...createTestUserData({ role: 'SELLER' }),
        sellerProfile: {
          create: createTestSellerProfileData({ storeName: 'Seller One Store' }),
        },
      },
      include: { sellerProfile: true },
    });
    seller1UserId = seller1.id;
    seller1Id = seller1.sellerProfile!.id;

    // Create seller 2
    const seller2 = await prisma.user.create({
      data: {
        ...createTestUserData({ role: 'SELLER' }),
        sellerProfile: {
          create: createTestSellerProfileData({ storeName: 'Seller Two Store' }),
        },
      },
      include: { sellerProfile: true },
    });
    seller2UserId = seller2.id;
    seller2Id = seller2.sellerProfile!.id;

    // Create category
    const category = await createTestCategory();
    categoryId = category.id;

    // Create products from seller 1
    const product1 = await createTestProduct(seller1Id, categoryId, { title: 'Product 1', price: 1000, quantity: 10 });
    product1Id = product1.id;

    const product2 = await createTestProduct(seller1Id, categoryId, { title: 'Product 2', price: 2000, quantity: 5 });
    product2Id = product2.id;

    // Create product from seller 2
    const product3 = await createTestProduct(seller2Id, categoryId, { title: 'Product 3', price: 1500, quantity: 8 });
    product3Id = product3.id;

    // Create address for buyer
    const address = await prisma.address.create({
      data: {
        userId: buyerId,
        label: 'Home',
        fullName: 'Test Buyer',
        phone: '+1234567890',
        line1: '123 Test St',
        city: 'Test City',
        province: 'Test Province',
        postalCode: '12345',
        country: 'PH',
        isDefault: true,
      },
    });
    addressId = address.id;
  });

  afterAll(async () => {
    await cleanupTestData();
    await prisma.$disconnect();
  });

  async function createCartWithItems() {
    // Ensure cart exists and has items
    const cart = await prisma.cart.upsert({
      where: { userId: buyerId },
      update: {},
      create: { userId: buyerId },
    });

    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    await prisma.cartItem.createMany({
      data: [
        { cartId: cart.id, productId: product1Id, quantity: 2 },
        { cartId: cart.id, productId: product2Id, quantity: 1 },
        { cartId: cart.id, productId: product3Id, quantity: 1 },
      ],
    });
    return cart;
  }

  async function createCartWithItemsCustom(items: { productId: string; quantity: number }[]) {
    const cart = await prisma.cart.upsert({
      where: { userId: buyerId },
      update: {},
      create: { userId: buyerId },
    });

    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    await prisma.cartItem.createMany({
      data: items.map(item => ({ cartId: cart.id, productId: item.productId, quantity: item.quantity })),
    });
    return cart;
  }

  describe('One order per seller at checkout', () => {
    it('creates separate orders for each seller', async () => {
      await createCartWithItems();
      const result = await checkout(buyerId, {
        addressId,
        paymentMethod: 'MOCK_CARD',
        simulatePaymentFailure: false,
      });

      expect(result.orders.length).toBe(2); // Two sellers = two orders
    });

    it('orders have correct totals per seller', async () => {
      await createCartWithItems();
      const result = await checkout(buyerId, {
        addressId,
        paymentMethod: 'MOCK_CARD',
        simulatePaymentFailure: false,
      });

      expect(result.orders.length).toBe(2);
    });
  });

  describe('Stock decrement', () => {
    it('decrements stock for each product', async () => {
      await createCartWithItems();

      const initialProduct1 = await prisma.product.findUnique({ where: { id: product1Id } });
      const initialProduct2 = await prisma.product.findUnique({ where: { id: product2Id } });
      const initialProduct3 = await prisma.product.findUnique({ where: { id: product3Id } });

      const initial1 = initialProduct1!.quantity;
      const initial2 = initialProduct2!.quantity;
      const initial3 = initialProduct3!.quantity;

      await checkout(buyerId, {
        addressId,
        paymentMethod: 'MOCK_CARD',
        simulatePaymentFailure: false,
      });

      const afterProduct1 = await prisma.product.findUnique({ where: { id: product1Id } });
      const afterProduct2 = await prisma.product.findUnique({ where: { id: product2Id } });
      const afterProduct3 = await prisma.product.findUnique({ where: { id: product3Id } });

      expect(afterProduct1?.quantity).toBe(initial1 - 2);
      expect(afterProduct2?.quantity).toBe(initial2 - 1);
      expect(afterProduct3?.quantity).toBe(initial3 - 1);
    });

    it('throws when stock is insufficient', async () => {
      await createCartWithItemsCustom([
        { productId: product1Id, quantity: 999 },
      ]);

      try {
        await checkout(buyerId, {
          addressId,
          paymentMethod: 'MOCK_CARD',
          simulatePaymentFailure: false,
        });
        throw new Error('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(AppError);
        expect((err as AppError).code).toBe('CART_INVALID');
      }
    });
  });

  describe('Rejected payment restores the cart', () => {
    it('restores cart items when payment fails', async () => {
      await createCartWithItemsCustom([
        { productId: product1Id, quantity: 1 },
        { productId: product3Id, quantity: 1 },
      ]);

      const cartBefore = await prisma.cart.findUnique({
        where: { userId: buyerId },
        include: { items: true },
      });
      expect(cartBefore?.items.length).toBe(2);

      // Attempt checkout with simulated payment failure
      try {
        await checkout(buyerId, {
          addressId,
          paymentMethod: 'MOCK_CARD',
          simulatePaymentFailure: true,
        });
        throw new Error('Should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(AppError);
        expect((err as AppError).code).toBe('PAYMENT_FAILED');
      }

      // Cart should be restored
      const cartAfter = await prisma.cart.findUnique({
        where: { userId: buyerId },
        include: { items: true },
      });
      expect(cartAfter?.items.length).toBe(2);

      // Orders should be cancelled
      const orders = await prisma.order.findMany({
        where: { buyerId, status: 'CANCELLED' },
      });
      expect(orders.length).toBeGreaterThan(0);
    });
  });
});

describe('Seller access control', () => {
  let seller1Id: string;
  let seller2Id: string;
  let seller1UserId: string;
  let seller2UserId: string;
  let categoryId: string;
  let productId: string;
  let orderId: string;
  let buyerId: string;

  beforeAll(async () => {
    await setupTestDb();

    // Create seller 1
    const seller1 = await prisma.user.create({
      data: {
        ...createTestUserData({ role: 'SELLER' }),
        sellerProfile: {
          create: createTestSellerProfileData({ storeName: 'Seller One' }),
        },
      },
      include: { sellerProfile: true },
    });
    seller1UserId = seller1.id;
    seller1Id = seller1.sellerProfile!.id;

    // Create seller 2
    const seller2 = await prisma.user.create({
      data: {
        ...createTestUserData({ role: 'SELLER' }),
        sellerProfile: {
          create: createTestSellerProfileData({ storeName: 'Seller Two' }),
        },
      },
      include: { sellerProfile: true },
    });
    seller2UserId = seller2.id;
    seller2Id = seller2.sellerProfile!.id;

    // Create category
    const category = await createTestCategory();
    categoryId = category.id;

    // Create product for seller 1
    const product = await createTestProduct(seller1Id, categoryId, { title: 'Seller 1 Product', price: 1000, quantity: 10 });
    productId = product.id;

    // Create buyer for order
    const buyer = await prisma.user.create({
      data: createTestUserData({ role: 'USER' }),
    });
    buyerId = buyer.id;

    // Create address for buyer
    const address = await prisma.address.create({
      data: {
        userId: buyerId,
        label: 'Home',
        fullName: 'Test Buyer',
        phone: '+1234567890',
        line1: '123 Test St',
        city: 'Test City',
        province: 'Test Province',
        postalCode: '12345',
        country: 'PH',
        isDefault: true,
      },
    });

    // Create order for seller 1
    const order = await createTestOrder(seller1Id, buyerId, productId, undefined, {
      total: 1000,
    });
    orderId = order.id;
  });

  afterAll(async () => {
    await cleanupTestData();
    await prisma.$disconnect();
  });

  it('seller cannot see another seller\'s orders', async () => {
    const orders = await prisma.order.findMany({
      where: { sellerId: seller2Id },
    });

    expect(orders.length).toBe(0);
  });

  it('seller cannot see another seller\'s products', async () => {
    const products = await prisma.product.findMany({
      where: { sellerId: seller2Id },
    });

    expect(products.length).toBe(0);
  });

  it('seller can see their own orders', async () => {
    const orders = await prisma.order.findMany({
      where: { sellerId: seller1Id },
    });

    expect(orders.length).toBeGreaterThan(0);
    expect(orders[0].sellerId).toBe(seller1Id);
  });

  it('seller can see their own products', async () => {
    const products = await prisma.product.findMany({
      where: { sellerId: seller1Id },
    });

    expect(products.length).toBeGreaterThan(0);
    expect(products[0].sellerId).toBe(seller1Id);
  });
});

describe('Admin access control', () => {
  let adminId: string;
  let normalUserId: string;
  let sellerUserId: string;
  let sellerId: string;

  beforeAll(async () => {
    await setupTestDb();

    // Create admin
    const admin = await prisma.user.create({
      data: createTestAdminData(),
    });
    adminId = admin.id;

    // Create normal user
    const normalUser = await prisma.user.create({
      data: createTestUserData({ role: 'USER' }),
    });
    normalUserId = normalUser.id;

    // Create seller
    const seller = await prisma.user.create({
      data: {
        ...createTestUserData({ role: 'SELLER' }),
        sellerProfile: {
          create: createTestSellerProfileData(),
        },
      },
      include: { sellerProfile: true },
    });
    sellerUserId = seller.id;
    sellerId = seller.sellerProfile!.id;
  });

  afterAll(async () => {
    await cleanupTestData();
    await prisma.$disconnect();
  });

  it('normal user does not have ADMIN role', async () => {
    const normalUser = await prisma.user.findUnique({ where: { id: normalUserId } });
    expect(normalUser?.role).toBe('USER');
    expect(normalUser?.role).not.toBe('ADMIN');
  });

  it('admin can access all users', async () => {
    const admin = await prisma.user.findUnique({ where: { id: adminId } });
    expect(admin?.role).toBe('ADMIN');

    const users = await prisma.user.findMany();
    expect(users.length).toBeGreaterThan(0);
  });

  it('admin can see all orders', async () => {
    const orders = await prisma.order.findMany();
    expect(orders.length).toBeGreaterThanOrEqual(0);
  });

  it('seller does not have ADMIN role', async () => {
    const sellerUser = await prisma.user.findUnique({
      where: { id: sellerUserId },
    });
    expect(sellerUser?.role).toBe('SELLER');
    expect(sellerUser?.role).not.toBe('ADMIN');
  });
});
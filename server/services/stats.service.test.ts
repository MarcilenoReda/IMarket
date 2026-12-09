import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sellerStats, adminStats } from './stats.service.js';
import { setupTestDb, createTestUserData, createTestSellerProfileData, createTestAdminData, createTestCategory, createTestProduct, createTestOrder, cleanupTestData, prisma } from '../test/setup.js';

describe('Stats Service - Date Filter Bug', () => {
  let sellerId: string;
  let adminId: string;
  let buyerId: string;
  let productId: string;

  beforeAll(async () => {
    await setupTestDb();

    // Create a seller user with seller profile
    const seller = await prisma.user.create({
      data: {
        ...createTestUserData({ role: 'SELLER' }),
        sellerProfile: {
          create: createTestSellerProfileData(),
        },
      },
      include: { sellerProfile: true },
    });
    sellerId = seller.sellerProfile!.id;

    // Create an admin
    const admin = await prisma.user.create({
      data: createTestAdminData(),
    });
    adminId = admin.id;

    // Create a buyer
    const buyer = await prisma.user.create({
      data: createTestUserData({ role: 'USER' }),
    });
    buyerId = buyer.id;

    // Create a category
    const category = await createTestCategory();

    // Create a product
    const product = await createTestProduct(sellerId, category.id);
    productId = product.id;

    // Create an old order (more than 90 days ago)
    const oldDate = new Date();
    oldDate.setDate(oldDate.getDate() - 120);

    await createTestOrder(sellerId, buyerId, productId, oldDate, {
      id: '11111111-1111-1111-1111-111111111111',
      total: 5000,
      items: {
        create: {
          id: '22222222-2222-2222-2222-222222222222',
          productId,
          productTitle: 'Old Product',
          quantity: 5,
          unitPrice: 1000,
          lineTotal: 5000,
        },
      },
    });

    // Create a recent order (within 7 days)
    const recentDate = new Date();
    recentDate.setDate(recentDate.getDate() - 3);

    await createTestOrder(sellerId, buyerId, productId, recentDate, {
      id: '33333333-3333-3333-3333-333333333333',
      total: 4000,
      items: {
        create: {
          id: '44444444-4444-4444-4444-444444444444',
          productId,
          productTitle: 'Recent Product',
          quantity: 2,
          unitPrice: 2000,
          lineTotal: 4000,
        },
      },
    });
  });

  afterAll(async () => {
    await cleanupTestData();
    await prisma.$disconnect();
  });

  describe('sellerStats', () => {
    it('BUG: should filter by days parameter but currently returns all-time stats', async () => {
      // 7-day stats should only include recent order
      const stats7 = await sellerStats(sellerId, 7);

      // Total orders should be 1 (only the recent order)
      // Currently buggy: returns 2 (includes old order)
      expect(stats7.totalOrders).toBe(1);

      // Revenue should be 4000 (recent order only)
      // Currently buggy: returns 9000 (includes old order 5000 + recent 4000)
      expect(stats7.revenue).toBe(4000);

      // Units sold should be 2 (recent order only)
      // Currently buggy: returns 7 (5 + 2)
      expect(stats7.unitsSold).toBe(2);
    });

    it('should return correct 30-day stats', async () => {
      const stats30 = await sellerStats(sellerId, 30);

      expect(stats30.totalOrders).toBe(1);
      expect(stats30.revenue).toBe(4000);
      expect(stats30.unitsSold).toBe(2);
    });

    it('should return correct 90-day stats', async () => {
      const stats90 = await sellerStats(sellerId, 90);

      expect(stats90.totalOrders).toBe(1);
      expect(stats90.revenue).toBe(4000);
      expect(stats90.unitsSold).toBe(2);
    });
  });

  describe('adminStats', () => {
    it('BUG: should filter by days parameter but currently returns all-time stats', async () => {
      // 7-day admin stats
      const stats7 = await adminStats(7);

      // Revenue should be 4000 (recent order only)
      // Currently buggy: returns 9000 (includes old order 5000 + recent 4000)
      expect(stats7.revenue).toBe(4000);

      // Total orders should be 1
      // Currently buggy: returns 2
      expect(stats7.totalOrders).toBe(1);
    });

    it('should return correct 30-day stats', async () => {
      const stats30 = await adminStats(30);

      expect(stats30.revenue).toBe(4000);
      expect(stats30.totalOrders).toBe(1);
    });

    it('should return correct 90-day stats', async () => {
      const stats90 = await adminStats(90);

      expect(stats90.revenue).toBe(4000);
      expect(stats90.totalOrders).toBe(1);
    });
  });
});

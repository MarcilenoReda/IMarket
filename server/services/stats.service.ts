import { Prisma } from '@prisma/client';
import { LIMITS } from '../../shared/constants.js';
import type { AdminStatsDTO, SellerStatsDTO, TimePoint } from '../../shared/types.js';
import { toNumber } from '../lib/money.js';
import { prisma } from '../lib/prisma.js';
import { orderSummaryInclude, toOrderSummary } from '../serializers/order.js';
import { adminUserSelect, toAdminUser } from '../serializers/user.js';
import { sellerRating } from './seller.service.js';

interface SeriesRow {
  date: string;
  value: number;
}

/**
 * Daily series with zero-filled gaps (generate_series LEFT JOIN).
 * `table`/`valueExpr` are compile-time constants from this module, never user input.
 */
async function dailySeries(opts: {
  table: 'User' | 'Product' | 'Order';
  valueExpr: string;
  days: number;
  where?: Prisma.Sql;
}): Promise<TimePoint[]> {
  const table = Prisma.raw(`"${opts.table}"`);
  const valueExpr = Prisma.raw(opts.valueExpr);
  const extra = opts.where ?? Prisma.empty;
  const rows = await prisma.$queryRaw<SeriesRow[]>`
    SELECT to_char(d.day, 'YYYY-MM-DD') AS "date", ${valueExpr} AS "value"
    FROM generate_series(
      date_trunc('day', NOW()) - make_interval(days => ${opts.days - 1}::int),
      date_trunc('day', NOW()),
      interval '1 day'
    ) AS d(day)
    LEFT JOIN ${table} t ON date_trunc('day', t."createdAt") = d.day ${extra}
    GROUP BY d.day
    ORDER BY d.day`;
  return rows.map((r) => ({ date: r.date, value: Number(r.value) }));
}

function dateFilter(days: number) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return { createdAt: { gte: since } };
}

export async function sellerStats(sellerId: string, days = 30): Promise<SellerStatsDTO> {
  const notCancelled = { sellerId, status: { not: 'CANCELLED' as const } };
  const dateWhere = dateFilter(days);
  const notCancelledWithDate = { ...notCancelled, ...dateWhere };

  const [
    revenueAgg,
    totalOrders,
    pendingOrders,
    unitsAgg,
    productCount,
    activeProductCount,
    lowStock,
    lowStockCount,
    top,
    recent,
    sales,
    orders,
    rating,
  ] = await Promise.all([
    prisma.order.aggregate({ where: notCancelledWithDate, _sum: { total: true } }),
    prisma.order.count({ where: notCancelledWithDate }),
    prisma.order.count({
      where: { sellerId, status: { in: ['PENDING', 'CONFIRMED', 'PROCESSING'] }, ...dateWhere },
    }),
    prisma.orderItem.aggregate({ where: { order: notCancelledWithDate }, _sum: { quantity: true } }),
    prisma.product.count({ where: { sellerId, deletedAt: null } }),
    prisma.product.count({ where: { sellerId, deletedAt: null, isActive: true } }),
    prisma.product.findMany({
      where: { sellerId, deletedAt: null, quantity: { lte: LIMITS.lowStockThreshold } },
      orderBy: { quantity: 'asc' },
      take: 6,
      select: {
        id: true,
        title: true,
        quantity: true,
        images: { take: 1, orderBy: { position: 'asc' }, select: { url: true } },
      },
    }),
    prisma.product.count({
      where: { sellerId, deletedAt: null, quantity: { lte: LIMITS.lowStockThreshold } },
    }),
    prisma.orderItem.groupBy({
      by: ['productId', 'productTitle'],
      where: { order: notCancelledWithDate },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 5,
    }),
    prisma.order.findMany({
      where: { sellerId, ...dateWhere },
      include: orderSummaryInclude,
      orderBy: { createdAt: 'desc' },
      take: 6,
    }),
    dailySeries({
      table: 'Order',
      valueExpr: `COALESCE(SUM(t."total"), 0)::float`,
      days,
      where: Prisma.sql`AND t."sellerId" = ${sellerId}::uuid AND t."status" <> 'CANCELLED'`,
    }),
    dailySeries({ table: 'Order', valueExpr: `COUNT(t."id")::int`, days, where: Prisma.sql`AND t."sellerId" = ${sellerId}::uuid AND t."status" <> 'CANCELLED'` }),
    sellerRating(sellerId),
  ]);

  return {
    revenue: toNumber(revenueAgg._sum.total),
    totalOrders,
    pendingOrders,
    unitsSold: unitsAgg._sum.quantity ?? 0,
    productCount,
    activeProductCount,
    lowStockCount,
    rating,
    salesOverTime: sales,
    ordersOverTime: orders,
    topProducts: top.map((t) => ({
      id: t.productId,
      title: t.productTitle,
      unitsSold: t._sum.quantity ?? 0,
      revenue: toNumber(t._sum.lineTotal),
    })),
    lowStockProducts: lowStock.map((p) => ({
      id: p.id,
      title: p.title,
      quantity: p.quantity,
      image: p.images[0]?.url ?? null,
    })),
    recentOrders: recent.map(toOrderSummary),
  };
}

export async function adminStats(days = 30): Promise<AdminStatsDTO> {
  const dateWhere = dateFilter(days);
  const notCancelled = { status: { not: 'CANCELLED' as const } };
  const notCancelledWithDate = { ...notCancelled, ...dateWhere };

  const [
    totalUsers,
    totalSellers,
    totalProducts,
    activeProducts,
    totalOrders,
    revenueAgg,
    userGrowth,
    productGrowth,
    orderActivity,
    byCategory,
    byStatus,
    recentUsers,
    recentOrders,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.sellerProfile.count(),
    prisma.product.count({ where: { deletedAt: null } }),
    prisma.product.count({ where: { deletedAt: null, isActive: true } }),
    prisma.order.count({ where: notCancelledWithDate }),
    prisma.order.aggregate({ where: notCancelledWithDate, _sum: { total: true } }),
    dailySeries({ table: 'User', valueExpr: `COUNT(t."id")::int`, days }),
    dailySeries({
      table: 'Product',
      valueExpr: `COUNT(t."id")::int`,
      days,
      where: Prisma.sql`AND t."deletedAt" IS NULL`,
    }),
    dailySeries({ table: 'Order', valueExpr: `COUNT(t."id")::int`, days }),
    prisma.category.findMany({
      orderBy: { sortOrder: 'asc' },
      select: { name: true, _count: { select: { products: { where: { deletedAt: null } } } } },
    }),
    prisma.order.groupBy({ by: ['status'], _count: { _all: true }, where: dateWhere }),
    prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 6, select: adminUserSelect }),
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: orderSummaryInclude,
      where: dateWhere,
    }),
  ]);
  return {
    totalUsers,
    totalSellers,
    totalProducts,
    activeProducts,
    totalOrders,
    revenue: toNumber(revenueAgg._sum.total),
    userGrowth,
    productGrowth,
    orderActivity,
    productsByCategory: byCategory.map((c) => ({ name: c.name, count: c._count.products })),
    ordersByStatus: byStatus.map((s) => ({ status: s.status, count: s._count._all })),
    recentUsers: recentUsers.map(toAdminUser),
    recentOrders: recentOrders.map(toOrderSummary),
  };
}

/** Admin reports: revenue per category and top sellers for a period. */
export async function adminReports(days: number) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [revenueByCategory, topSellers, revenueSeries] = await Promise.all([
    prisma.$queryRaw<{ name: string; revenue: number; units: number }[]>`
      SELECT c."name", COALESCE(SUM(x."lineTotal"), 0)::float AS "revenue", COALESCE(SUM(x."quantity"), 0)::int AS "units"
      FROM "Category" c
      LEFT JOIN (
        SELECT p."categoryId", oi."lineTotal", oi."quantity"
        FROM "OrderItem" oi
        JOIN "Order" o ON o."id" = oi."orderId" AND o."status" <> 'CANCELLED' AND o."createdAt" >= ${since}
        JOIN "Product" p ON p."id" = oi."productId"
      ) x ON x."categoryId" = c."id"
      GROUP BY c."name", c."sortOrder"
      ORDER BY "revenue" DESC`,
    prisma.$queryRaw<{ id: string; storeName: string; revenue: number; orders: number }[]>`
      SELECT s."id", s."storeName", COALESCE(SUM(o."total"), 0)::float AS "revenue", COUNT(o."id")::int AS "orders"
      FROM "SellerProfile" s
      JOIN "Order" o ON o."sellerId" = s."id" AND o."status" <> 'CANCELLED' AND o."createdAt" >= ${since}
      GROUP BY s."id", s."storeName"
      ORDER BY "revenue" DESC
      LIMIT 10`,
    dailySeries({
      table: 'Order',
      valueExpr: `COALESCE(SUM(t."total"), 0)::float`,
      days,
      where: Prisma.sql`AND t."status" <> 'CANCELLED'`,
    }),
  ]);
  return { days, revenueByCategory, topSellers, revenueSeries };
}
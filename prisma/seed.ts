/* eslint-disable no-console */
/**
 * Seeds a realistic, internally-consistent demo dataset.
 * Run with: npx prisma db seed   (or: npm run db:seed)
 * Idempotent: wipes MarketHub tables first — never run against production data you care about.
 */
import { PrismaClient, Prisma, type OrderStatus, type PaymentMethod, type PaymentStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { SELLER_STATUS_TRANSITIONS, shippingFeeFor } from '../shared/constants.js';
import {
  DEMO_PASSWORD,
  admin,
  buyers,
  categories,
  products,
  reviewComments,
  sellers,
} from './seed-data.js';

const prisma = new PrismaClient();
const DAY = 24 * 60 * 60 * 1000;

// Deterministic PRNG so every seed produces the same dataset.
let state = 20260930;
const rand = () => {
  state = (state * 1664525 + 1013904223) % 4294967296;
  return state / 4294967296;
};
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]!;
const daysAgo = (d: number, jitterHours = 0) =>
  new Date(Date.now() - d * DAY - Math.floor(rand() * jitterHours) * 60 * 60 * 1000);

function orderNumber(date: Date) {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const suffix = Array.from(randomBytes(6), (b) => alphabet[b % alphabet.length]).join('');
  const y = String(date.getUTCFullYear()).slice(2);
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `MH-${y}${m}${d}-${suffix}`;
}

async function wipe() {
  // Child tables first to respect foreign keys.
  await prisma.$transaction([
    prisma.message.deleteMany(),
    prisma.conversation.deleteMany(),
    prisma.review.deleteMany(),
    prisma.orderStatusEvent.deleteMany(),
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.cartItem.deleteMany(),
    prisma.cart.deleteMany(),
    prisma.favorite.deleteMany(),
    prisma.productImage.deleteMany(),
    prisma.product.deleteMany(),
    prisma.category.deleteMany(),
    prisma.address.deleteMany(),
    prisma.sellerProfile.deleteMany(),
    prisma.session.deleteMany(),
    prisma.passwordResetToken.deleteMany(),
    prisma.rateLimit.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

async function main() {
  console.log('Seeding MarketHub…');
  await wipe();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // ─── Categories ────────────────────────────────────────────────────────
  const categoryIds: Record<string, string> = {};
  for (const [i, c] of categories.entries()) {
    const row = await prisma.category.create({ data: { ...c, sortOrder: i } });
    categoryIds[c.slug] = row.id;
  }

  // ─── Users ─────────────────────────────────────────────────────────────
  await prisma.user.create({
    data: {
      ...admin,
      passwordHash,
      role: 'ADMIN',
      createdAt: daysAgo(90),
      cart: { create: {} },
    },
  });

  const sellerIds: Record<string, string> = {};
  const sellerUserIds: Record<string, string> = {};
  for (const [i, s] of sellers.entries()) {
    const user = await prisma.user.create({
      data: {
        name: s.name,
        email: s.email,
        passwordHash,
        role: 'SELLER',
        bio: s.bio,
        createdAt: daysAgo(80 - i * 6),
        cart: { create: {} },
        sellerProfile: {
          create: { storeName: s.storeName, bio: s.bio, location: s.location, createdAt: daysAgo(78 - i * 6) },
        },
      },
      include: { sellerProfile: true },
    });
    sellerIds[s.key] = user.sellerProfile!.id;
    sellerUserIds[s.key] = user.id;
  }

  const buyerRows = [];
  for (const [i, b] of buyers.entries()) {
    const user = await prisma.user.create({
      data: {
        name: b.name,
        email: b.email,
        phone: b.phone,
        passwordHash,
        status: 'status' in b ? b.status : 'ACTIVE',
        createdAt: daysAgo(55 - i * 9, 20),
        cart: { create: {} },
        addresses: {
          create: {
            label: 'Home',
            fullName: b.name,
            phone: b.phone,
            line1: `${100 + i * 17} ${pick(['Roxas Ave', 'J.P. Laurel Ave', 'Quimpo Blvd', 'C.M. Recto St', 'Ecoland Dr'])}`,
            line2: pick(['Unit 3B', null, 'Near Barangay Hall', null]),
            city: 'Davao City',
            province: 'Davao del Sur',
            postalCode: '8000',
            country: 'PH',
            isDefault: true,
          },
        },
      },
      include: { addresses: true },
    });
    buyerRows.push(user);
  }
  // A few more recent sign-ups so the user-growth chart has shape.
  for (let i = 0; i < 8; i++) {
    await prisma.user.create({
      data: {
        name: pick(['Lea', 'Marco', 'Ivy', 'Noel', 'Tess', 'Ramon', 'Joy', 'Ben']) + ' ' + pick(['Aquino', 'Bautista', 'Dizon', 'Ocampo', 'Ramos']),
        email: `member${i + 1}@markethub.dev`,
        passwordHash,
        createdAt: daysAgo(Math.floor(rand() * 28), 20),
        cart: { create: {} },
      },
    });
  }

  // ─── Products ──────────────────────────────────────────────────────────
  const productRows: Record<string, { id: string; price: Prisma.Decimal; title: string; sellerId: string; image: string }> = {};
  for (const p of products) {
    const row = await prisma.product.create({
      data: {
        sellerId: sellerIds[p.seller]!,
        categoryId: categoryIds[p.category]!,
        title: p.title,
        description: p.description,
        price: p.price,
        quantity: p.quantity,
        condition: p.condition,
        tags: p.tags,
        location: sellers.find((s) => s.key === p.seller)!.location,
        createdAt: daysAgo(p.daysAgo, 12),
        images: {
          create: p.images.map((img, position) => ({
            url: `/seed/${img}.webp`,
            provider: 'seed',
            alt: p.title,
            position,
          })),
        },
      },
    });
    productRows[p.key] = { id: row.id, price: row.price, title: row.title, sellerId: row.sellerId, image: `/seed/${p.images[0]}.webp` };
  }

  // ─── Orders (+ payments, events, inventory, reviews) ───────────────────
  const activeBuyers = buyerRows.filter((b) => b.status === 'ACTIVE');
  const buyable = products.filter((p) => p.quantity > 0 || p.key === 'cutting-board');
  const statusFlow: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
  let orderCount = 0;
  let reviewCount = 0;

  for (let i = 0; i < 34; i++) {
    const buyer = pick(activeBuyers);
    const address = buyer.addresses[0]!;
    const seedProduct = pick(buyable);
    const product = productRows[seedProduct.key]!;
    // Optionally add a second item from the same seller.
    const sameSeller = buyable.filter((p) => p.seller === seedProduct.seller && p.key !== seedProduct.key);
    const lines = [{ key: seedProduct.key, qty: rand() < 0.8 ? 1 : 2 }];
    if (rand() < 0.35 && sameSeller.length) lines.push({ key: pick(sameSeller).key, qty: 1 });

    const age = Math.floor(rand() * 58) + 1;
    const createdAt = daysAgo(age, 20);
    // Older orders are further along the fulfilment flow.
    let status: OrderStatus;
    if (rand() < 0.08) status = 'CANCELLED';
    else if (age > 10) status = 'DELIVERED';
    else if (age > 6) status = pick(['SHIPPED', 'DELIVERED'] as const);
    else if (age > 3) status = pick(['PROCESSING', 'SHIPPED'] as const);
    else status = pick(['PENDING', 'CONFIRMED'] as const);

    const items = lines.map((l) => {
      const p = productRows[l.key]!;
      return { ...p, qty: l.qty, lineTotal: p.price.times(l.qty) };
    });
    const subtotal = items.reduce((s, it) => s.plus(it.lineTotal), new Prisma.Decimal(0));
    const shippingFee = new Prisma.Decimal(shippingFeeFor(subtotal.toNumber()));
    const total = subtotal.plus(shippingFee);
    const method: PaymentMethod = rand() < 0.7 ? 'MOCK_CARD' : 'CASH_ON_DELIVERY';

    // Build a plausible status history.
    const events: { status: OrderStatus; note: string; createdAt: Date }[] = [
      { status: 'PENDING', note: 'Order placed.', createdAt },
    ];
    if (status === 'CANCELLED') {
      events.push({ status: 'CANCELLED', note: 'Cancelled by buyer.', createdAt: new Date(createdAt.getTime() + 3 * 60 * 60 * 1000) });
    } else {
      const target = statusFlow.indexOf(status);
      for (let s = 1; s <= target; s++) {
        const next = statusFlow[s]!;
        if (!SELLER_STATUS_TRANSITIONS[statusFlow[s - 1]!].includes(next)) break;
        events.push({
          status: next,
          note:
            next === 'CONFIRMED' && method === 'MOCK_CARD'
              ? 'Payment authorised by the mock payment provider (simulated — no real charge).'
              : next === 'SHIPPED'
                ? 'Handed to courier.'
                : '',
          createdAt: new Date(createdAt.getTime() + s * 20 * 60 * 60 * 1000),
        });
      }
    }

    const paymentStatus: PaymentStatus =
      status === 'CANCELLED'
        ? method === 'MOCK_CARD' ? 'REFUNDED' : 'FAILED'
        : method === 'MOCK_CARD' || status === 'DELIVERED' ? 'SUCCEEDED' : 'PENDING';

    const payment = await prisma.payment.create({
      data: {
        userId: buyer.id,
        provider: method === 'MOCK_CARD' ? 'MOCK' : 'MANUAL',
        method,
        status: paymentStatus,
        amount: total,
        providerRef: method === 'MOCK_CARD' ? `mock_pay_${randomBytes(6).toString('hex')}` : null,
        createdAt,
      },
    });
    const order = await prisma.order.create({
      data: {
        orderNumber: orderNumber(createdAt),
        buyerId: buyer.id,
        sellerId: product.sellerId,
        status,
        subtotal,
        shippingFee,
        total,
        createdAt,
        updatedAt: events[events.length - 1]!.createdAt,
        shipFullName: address.fullName,
        shipPhone: address.phone,
        shipLine1: address.line1,
        shipLine2: address.line2,
        shipCity: address.city,
        shipProvince: address.province,
        shipPostalCode: address.postalCode,
        shipCountry: address.country,
        paymentId: payment.id,
        items: {
          create: items.map((it) => ({
            productId: it.id,
            productTitle: it.title,
            productImage: it.image,
            unitPrice: it.price,
            quantity: it.qty,
            lineTotal: it.lineTotal,
          })),
        },
        events: { create: events.map((e) => ({ ...e, note: e.note || null })) },
      },
      include: { items: true },
    });
    orderCount++;

    if (status !== 'CANCELLED') {
      // Seed quantities represent stock *after* these historical sales.
      for (const it of items) {
        await prisma.product.update({ where: { id: it.id }, data: { soldCount: { increment: it.qty } } });
      }
    }

    // Most delivered purchases get reviewed.
    if (status === 'DELIVERED') {
      for (const item of order.items) {
        if (rand() < 0.75) {
          const rating = rand() < 0.65 ? 5 : rand() < 0.8 ? 4 : 3;
          await prisma.review.create({
            data: {
              userId: buyer.id,
              productId: item.productId,
              orderItemId: item.id,
              rating,
              comment: pick(reviewComments[rating]!),
              createdAt: new Date(createdAt.getTime() + 5 * DAY),
            },
          });
          reviewCount++;
        }
      }
    }
  }

  // Denormalised rating aggregates derived from Review rows.
  const aggregates = await prisma.review.groupBy({ by: ['productId'], _avg: { rating: true }, _count: { _all: true } });
  for (const a of aggregates) {
    await prisma.product.update({
      where: { id: a.productId },
      data: { ratingAvg: Math.round((a._avg.rating ?? 0) * 100) / 100, ratingCount: a._count._all },
    });
  }

  // ─── Favorites ─────────────────────────────────────────────────────────
  let favCount = 0;
  for (const buyer of activeBuyers) {
    const chosen = new Set<string>();
    while (chosen.size < 4) chosen.add(pick(Object.values(productRows)).id);
    for (const productId of chosen) {
      await prisma.favorite.create({ data: { userId: buyer.id, productId } });
      favCount++;
    }
  }

  // ─── A cart and a conversation for the main demo buyer ─────────────────
  const jamie = buyerRows[0]!;
  const jamieCart = await prisma.cart.findUniqueOrThrow({ where: { userId: jamie.id } });
  await prisma.cartItem.createMany({
    data: [
      { cartId: jamieCart.id, productId: productRows['keyboard']!.id, quantity: 1 },
      { cartId: jamieCart.id, productId: productRows['pour-over']!.id, quantity: 1 },
    ],
  });
  const convo = await prisma.conversation.create({
    data: {
      buyerId: jamie.id,
      sellerId: sellerIds['tech']!,
      productId: productRows['camera']!.id,
      lastMessageAt: daysAgo(1),
      createdAt: daysAgo(2),
    },
  });
  await prisma.message.createMany({
    data: [
      { conversationId: convo.id, senderId: jamie.id, body: 'Hi! Is the X-T30 II still available? Can we meet at SM Lanang?', createdAt: daysAgo(2), readAt: daysAgo(2) },
      { conversationId: convo.id, senderId: sellerUserIds['tech']!, body: 'Yes, still available! Saturday afternoon works for me.', createdAt: daysAgo(1), readAt: null },
    ],
  });

  console.log(
    `Done: ${categories.length} categories, ${products.length} products, ${buyers.length + sellers.length + 9} users, ${orderCount} orders, ${reviewCount} reviews, ${favCount} favorites.`,
  );
  console.log(`Demo password for every account: ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

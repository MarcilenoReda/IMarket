import type { AuthUser } from '../types.js';
import type { ConversationDTO, MessageDTO } from '../../shared/types.js';
import { Errors } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

const conversationInclude = {
  product: {
    select: {
      id: true,
      title: true,
      images: { take: 1, orderBy: { position: 'asc' as const }, select: { url: true } },
    },
  },
  buyer: { select: { id: true, name: true, avatarUrl: true } },
  seller: { select: { id: true, storeName: true, userId: true } },
  messages: { orderBy: { createdAt: 'desc' as const }, take: 1 },
};

function participantWhere(user: AuthUser) {
  return {
    OR: [
      { buyerId: user.id },
      ...(user.sellerProfileId ? [{ sellerId: user.sellerProfileId }] : []),
    ],
  };
}

export async function listConversations(user: AuthUser): Promise<ConversationDTO[]> {
  const rows = await prisma.conversation.findMany({
    where: participantWhere(user),
    include: conversationInclude,
    orderBy: { lastMessageAt: 'desc' },
    take: 50,
  });
  const unread = await prisma.message.groupBy({
    by: ['conversationId'],
    where: {
      conversationId: { in: rows.map((r) => r.id) },
      senderId: { not: user.id },
      readAt: null,
    },
    _count: { _all: true },
  });
  return rows.map((c) => {
    const last = c.messages[0];
    return {
      id: c.id,
      product: {
        id: c.product.id,
        title: c.product.title,
        image: c.product.images[0]?.url ?? null,
      },
      buyer: c.buyer,
      seller: c.seller,
      lastMessage: last
        ? { body: last.body, createdAt: last.createdAt.toISOString(), senderId: last.senderId }
        : null,
      unreadCount: unread.find((u) => u.conversationId === c.id)?._count._all ?? 0,
      lastMessageAt: c.lastMessageAt.toISOString(),
    };
  });
}

export async function unreadCount(user: AuthUser) {
  return prisma.message.count({
    where: { conversation: participantWhere(user), senderId: { not: user.id }, readAt: null },
  });
}

async function assertParticipant(user: AuthUser, conversationId: string) {
  const convo = await prisma.conversation.findFirst({
    where: { id: conversationId, ...participantWhere(user) },
  });
  if (!convo) throw Errors.notFound('Conversation');
  return convo;
}

export async function getMessages(user: AuthUser, conversationId: string): Promise<MessageDTO[]> {
  await assertParticipant(user, conversationId);
  await prisma.message.updateMany({
    where: { conversationId, senderId: { not: user.id }, readAt: null },
    data: { readAt: new Date() },
  });
  const rows = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: 'asc' },
    take: 200,
  });
  return rows.map((m) => ({
    id: m.id,
    body: m.body,
    senderId: m.senderId,
    createdAt: m.createdAt.toISOString(),
    readAt: m.readAt?.toISOString() ?? null,
  }));
}

export async function startConversation(user: AuthUser, productId: string, body: string) {
  const product = await prisma.product.findFirst({
    where: { id: productId, deletedAt: null },
    select: { sellerId: true, seller: { select: { userId: true } } },
  });
  if (!product) throw Errors.notFound('Product');
  if (product.seller.userId === user.id)
    throw Errors.badRequest('You cannot message yourself.', 'OWN_PRODUCT');
  return prisma.$transaction(async (tx) => {
    const convo = await tx.conversation.upsert({
      where: {
        buyerId_sellerId_productId: { buyerId: user.id, sellerId: product.sellerId, productId },
      },
      update: { lastMessageAt: new Date() },
      create: { buyerId: user.id, sellerId: product.sellerId, productId },
    });
    await tx.message.create({ data: { conversationId: convo.id, senderId: user.id, body } });
    return { id: convo.id };
  });
}

export async function sendMessage(user: AuthUser, conversationId: string, body: string) {
  await assertParticipant(user, conversationId);
  const [message] = await prisma.$transaction([
    prisma.message.create({ data: { conversationId, senderId: user.id, body } }),
    prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() },
    }),
  ]);
  return {
    id: message.id,
    body: message.body,
    senderId: message.senderId,
    createdAt: message.createdAt.toISOString(),
    readAt: null,
  } satisfies MessageDTO;
}

import bcrypt from 'bcryptjs';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '../../shared/schemas/auth.js';
import { env } from '../env.js';
import { generateToken, hashToken } from '../lib/crypto.js';
import { AppError, Errors } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { sessionUserSelect, toSessionUser } from '../serializers/user.js';
import { emailProvider } from './email/index.js';

const BCRYPT_COST = 12;
const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour
// Pre-computed hash used to keep login timing constant for unknown emails.
const DUMMY_HASH = '$2b$12$hL3pJmBqCPQHxl2oX8ZfkOeHOncJZ/DLaWiIJhyjYoX/U7jd48QN.';

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_COST);

interface SessionMeta {
  userAgent?: string;
  ipAddress?: string;
}

export async function createSession(userId: string, meta: SessionMeta) {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + env().SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      userAgent: meta.userAgent?.slice(0, 255),
      ipAddress: meta.ipAddress?.slice(0, 64),
    },
  });
  return { token, expiresAt };
}

export async function register(input: RegisterInput, meta: SessionMeta) {
  const email = input.email.toLowerCase();
  const exists = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true },
  });
  if (exists) throw Errors.conflict('An account with this email already exists.', 'EMAIL_TAKEN');

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email,
      passwordHash: await hashPassword(input.password),
      cart: { create: {} },
    },
    select: sessionUserSelect,
  });
  const session = await createSession(user.id, meta);
  return { user: toSessionUser(user), session };
}

export async function login(input: LoginInput, meta: SessionMeta) {
  const user = await prisma.user.findFirst({
    where: { email: { equals: input.email, mode: 'insensitive' } },
    select: { ...sessionUserSelect, passwordHash: true },
  });
  const valid = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
  }
  if (user.status === 'SUSPENDED') {
    throw Errors.forbidden('This account has been suspended.', 'ACCOUNT_SUSPENDED');
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const session = await createSession(user.id, meta);
  const { passwordHash: _omit, ...safe } = user;
  return { user: toSessionUser(safe), session };
}

export async function logout(sessionId: string | null) {
  if (sessionId) await prisma.session.deleteMany({ where: { id: sessionId } });
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: sessionUserSelect });
  if (!user) throw Errors.unauthorized();
  return toSessionUser(user);
}

/**
 * Always resolves the same way whether or not the email exists, so the endpoint
 * cannot be used to enumerate accounts.
 */
export async function requestPasswordReset(email: string): Promise<{ devResetUrl?: string }> {
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' }, status: { not: 'SUSPENDED' } },
    select: { id: true, email: true },
  });
  if (!user) return {};

  const token = generateToken();
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + RESET_TTL_MS),
      },
    }),
  ]);
  const url = `${env().APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
  await emailProvider.send({
    to: user.email,
    subject: 'Reset your MarketHub password',
    text: `Use this link within 1 hour to reset your password: ${url}`,
  });
  return env().EXPOSE_DEV_RESET_LINKS ? { devResetUrl: url } : {};
}

export async function resetPassword(input: ResetPasswordInput) {
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(input.token) },
  });
  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    throw Errors.badRequest('This reset link is invalid or has expired.', 'INVALID_RESET_TOKEN');
  }
  const passwordHash = await hashPassword(input.password);
  // Mark token used, update password and revoke every session atomically.
  await prisma.$transaction([
    prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    prisma.session.deleteMany({ where: { userId: record.userId } }),
  ]);
}

export async function changePassword(
  userId: string,
  currentSessionId: string | null,
  input: ChangePasswordInput,
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!user || !(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
    throw Errors.validation({ currentPassword: ['Current password is incorrect.'] });
  }
  const passwordHash = await hashPassword(input.newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    // Sign out every other device.
    prisma.session.deleteMany({
      where: { userId, ...(currentSessionId ? { id: { not: currentSessionId } } : {}) },
    }),
  ]);
}

export async function listSessions(userId: string, currentSessionId: string | null) {
  const sessions = await prisma.session.findMany({
    where: { userId, expiresAt: { gt: new Date() } },
    orderBy: { lastUsedAt: 'desc' },
    select: { id: true, userAgent: true, ipAddress: true, createdAt: true, lastUsedAt: true },
  });
  return sessions.map((s) => ({ ...s, current: s.id === currentSessionId }));
}

export async function revokeOtherSessions(userId: string, currentSessionId: string | null) {
  const { count } = await prisma.session.deleteMany({
    where: { userId, ...(currentSessionId ? { id: { not: currentSessionId } } : {}) },
  });
  return count;
}

import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Role } from '@prisma/client';
import { env, isProduction } from '../env.js';
import { Errors } from '../lib/errors.js';
import { hashToken } from '../lib/crypto.js';
import { prisma } from '../lib/prisma.js';
import type { AppEnv, AuthUser } from '../types.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** `__Host-` prefix forces Secure + Path=/ + no Domain in production browsers. */
export const sessionCookieName = () => (isProduction() ? '__Host-mh_session' : 'mh_session');

export function setSessionCookie(c: Context, token: string, expiresAt: Date) {
  setCookie(c, sessionCookieName(), token, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: 'Lax',
    path: '/',
    expires: expiresAt,
  });
}

export function clearSessionCookie(c: Context) {
  deleteCookie(c, sessionCookieName(), { path: '/', secure: isProduction() });
}

/**
 * Resolves the session cookie into `c.var.user`. Never throws for anonymous
 * requests — route-level guards decide what requires authentication.
 */
export const loadSession: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('user', null);
  c.set('sessionId', null);
  const token = getCookie(c, sessionCookieName());
  if (!token) return next();

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          status: true,
          sellerProfile: { select: { id: true } },
        },
      },
    },
  });

  const now = Date.now();
  if (!session || session.expiresAt.getTime() <= now || session.user.status === 'SUSPENDED') {
    if (session) await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    clearSessionCookie(c);
    return next();
  }

  // Sliding expiration: renew when less than half of the lifetime remains.
  const ttl = env().SESSION_TTL_DAYS * DAY_MS;
  const needsRenewal = session.expiresAt.getTime() - now < ttl / 2;
  const needsTouch = now - session.lastUsedAt.getTime() > 60 * 60 * 1000;
  if (needsRenewal || needsTouch) {
    const expiresAt = needsRenewal ? new Date(now + ttl) : session.expiresAt;
    await prisma.session.update({
      where: { id: session.id },
      data: { lastUsedAt: new Date(now), expiresAt },
    });
    if (needsRenewal) setSessionCookie(c, token, expiresAt);
  }

  const { sellerProfile, ...user } = session.user;
  c.set('user', { ...user, sellerProfileId: sellerProfile?.id ?? null });
  c.set('sessionId', session.id);
  return next();
};

export function currentUser(c: Context<AppEnv>): AuthUser {
  const user = c.get('user');
  if (!user) throw Errors.unauthorized();
  return user;
}

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!c.get('user'))
    throw Errors.unauthorized(
      'Your session has expired. Please sign in again.',
      'SESSION_REQUIRED',
    );
  return next();
};

/** Blocks RESTRICTED accounts from write actions (buying, selling, reviewing, messaging). */
export const requireActive: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = currentUser(c);
  if (user.status !== 'ACTIVE') {
    throw Errors.forbidden(
      'Your account is restricted. Contact support to restore full access.',
      'ACCOUNT_RESTRICTED',
    );
  }
  return next();
};

export const requireRole =
  (...roles: Role[]): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    const user = currentUser(c);
    if (!roles.includes(user.role)) throw Errors.forbidden();
    return next();
  };

/** Seller routes need a SellerProfile (admins may also own one). */
export const requireSeller: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = currentUser(c);
  if (!user.sellerProfileId || (user.role !== 'SELLER' && user.role !== 'ADMIN')) {
    throw Errors.forbidden('You need a seller account to do that.', 'SELLER_REQUIRED');
  }
  return next();
};

export function sellerIdOf(c: Context<AppEnv>): string {
  const id = currentUser(c).sellerProfileId;
  if (!id) throw Errors.forbidden('You need a seller account to do that.', 'SELLER_REQUIRED');
  return id;
}

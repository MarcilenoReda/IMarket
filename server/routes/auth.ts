import { Hono } from 'hono';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../../shared/schemas/auth.js';
import { idParamSchema } from '../../shared/schemas/common.js';
import {
  clearSessionCookie,
  currentUser,
  requireAuth,
  setSessionCookie,
} from '../middleware/auth.js';
import { clientIp, rateLimit } from '../middleware/rateLimit.js';
import { ok, created } from '../lib/http.js';
import { Errors } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { body, params } from '../lib/validate.js';
import * as auth from '../services/auth.service.js';
import type { AppEnv } from '../types.js';

export const authRoutes = new Hono<AppEnv>();

const meta = (c: Parameters<typeof clientIp>[0]) => ({
  userAgent: c.req.header('user-agent'),
  ipAddress: clientIp(c),
});

// Brute-force protection: per-IP limits on credential endpoints.
const authLimiter = rateLimit({ name: 'auth', limit: 10, windowSec: 60, key: (c) => clientIp(c) });
const resetLimiter = rateLimit({
  name: 'reset',
  limit: 5,
  windowSec: 15 * 60,
  key: (c) => clientIp(c),
});

authRoutes.post('/register', authLimiter, async (c) => {
  const input = await body(c, registerSchema);
  const { user, session } = await auth.register(input, meta(c));
  setSessionCookie(c, session.token, session.expiresAt);
  return created(c, { user });
});

authRoutes.post('/login', authLimiter, async (c) => {
  const input = await body(c, loginSchema);
  const { user, session } = await auth.login(input, meta(c));
  setSessionCookie(c, session.token, session.expiresAt);
  return ok(c, { user });
});

authRoutes.post('/logout', async (c) => {
  await auth.logout(c.get('sessionId'));
  clearSessionCookie(c);
  return ok(c, { loggedOut: true });
});

/** Returns `null` for anonymous visitors so the client can bootstrap without a 401. */
authRoutes.get('/me', async (c) => {
  const user = c.get('user');
  return ok(c, { user: user ? await auth.getMe(user.id) : null });
});

authRoutes.post('/forgot-password', resetLimiter, async (c) => {
  const { email } = await body(c, forgotPasswordSchema);
  const result = await auth.requestPasswordReset(email);
  return ok(c, {
    message: 'If an account exists for that email, a reset link has been sent.',
    ...result,
  });
});

authRoutes.post('/reset-password', resetLimiter, async (c) => {
  const input = await body(c, resetPasswordSchema);
  await auth.resetPassword(input);
  clearSessionCookie(c);
  return ok(c, { message: 'Your password has been reset. Please sign in.' });
});

authRoutes.post('/change-password', requireAuth, authLimiter, async (c) => {
  const input = await body(c, changePasswordSchema);
  await auth.changePassword(currentUser(c).id, c.get('sessionId'), input);
  return ok(c, { message: 'Password updated. Other devices have been signed out.' });
});

authRoutes.get('/sessions', requireAuth, async (c) =>
  ok(c, await auth.listSessions(currentUser(c).id, c.get('sessionId'))),
);

authRoutes.delete('/sessions/:id', requireAuth, async (c) => {
  const { id } = params(c, idParamSchema);
  const { count } = await prisma.session.deleteMany({ where: { id, userId: currentUser(c).id } });
  if (count === 0) throw Errors.notFound('Session');
  return ok(c, { revoked: true });
});

authRoutes.post('/sessions/revoke-others', requireAuth, async (c) =>
  ok(c, { revoked: await auth.revokeOtherSessions(currentUser(c).id, c.get('sessionId')) }),
);

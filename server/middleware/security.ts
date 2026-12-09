import type { MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import { env } from '../env.js';
import { Errors } from '../lib/errors.js';
import type { AppEnv } from '../types.js';

function allowedOrigins(): string[] {
  const { APP_URL, CORS_ORIGINS } = env();
  const extra = CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const origins = [new URL(APP_URL).origin, ...extra];
  if (process.env.VERCEL_URL) origins.push(`https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_BRANCH_URL) origins.push(`https://${process.env.VERCEL_BRANCH_URL}`);
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL)
    origins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  return origins;
}

export const corsMiddleware = (): MiddlewareHandler =>
  cors({
    origin: (origin) => (allowedOrigins().includes(origin) ? origin : null),
    credentials: true,
    allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type'],
    maxAge: 600,
  });

/**
 * CSRF defence in depth: cookies are SameSite=Lax, and every state-changing
 * request must come from an allowed Origin (or same host).
 */
export const originCheck: MiddlewareHandler<AppEnv> = async (c, next) => {
  const method = c.req.method;
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return next();
  const origin = c.req.header('origin');
  if (!origin) {
    // Non-browser clients (curl, tests) don't send Origin; browsers always do on cross-site POSTs.
    return next();
  }
  const host = c.req.header('x-forwarded-host') ?? c.req.header('host');
  let sameHost: boolean;
  try {
    sameHost = new URL(origin).host === host;
  } catch {
    sameHost = false;
  }
  if (!sameHost && !allowedOrigins().includes(origin)) {
    throw Errors.forbidden('Cross-origin request blocked.', 'INVALID_ORIGIN');
  }
  return next();
};

export const securityHeaders: MiddlewareHandler = async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('X-Robots-Tag', 'noindex'); // API responses should never be indexed
  if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'no-store');
};

import type { Context, MiddlewareHandler } from 'hono';
import { Errors } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { prisma } from '../lib/prisma.js';
import type { AppEnv } from '../types.js';

export function clientIp(c: Context): string {
  const fwd = c.req.header('x-forwarded-for');
  return fwd?.split(',')[0]?.trim() || c.req.header('x-real-ip') || 'unknown';
}

/**
 * Fixed-window rate limiter backed by PostgreSQL, so limits are shared across
 * all serverless instances (an in-memory counter would reset per cold start).
 * Uses a single atomic upsert per request.
 */
export function rateLimit(opts: {
  name: string;
  limit: number;
  windowSec: number;
  key?: (c: Context<AppEnv>) => string;
}): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const identity = opts.key?.(c) ?? c.get('user')?.id ?? clientIp(c);
    const key = `${opts.name}:${identity}`;
    try {
      const rows = await prisma.$queryRaw<{ count: number; resetAt: Date }[]>`
        INSERT INTO "RateLimit" ("key", "count", "resetAt", "updatedAt")
        VALUES (${key}, 1, NOW() + make_interval(secs => ${opts.windowSec}::double precision), NOW())
        ON CONFLICT ("key") DO UPDATE SET
          "count" = CASE WHEN "RateLimit"."resetAt" <= NOW() THEN 1 ELSE "RateLimit"."count" + 1 END,
          "resetAt" = CASE WHEN "RateLimit"."resetAt" <= NOW()
                           THEN NOW() + make_interval(secs => ${opts.windowSec}::double precision)
                           ELSE "RateLimit"."resetAt" END,
          "updatedAt" = NOW()
        RETURNING "count", "resetAt"`;
      const row = rows[0];
      if (row) {
        const remaining = Math.max(0, opts.limit - row.count);
        c.header('RateLimit-Limit', String(opts.limit));
        c.header('RateLimit-Remaining', String(remaining));
        if (row.count > opts.limit) {
          const retry = Math.max(1, Math.ceil((row.resetAt.getTime() - Date.now()) / 1000));
          c.header('Retry-After', String(retry));
          throw Errors.tooManyRequests();
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AppError') throw err;
      // Fail open: a limiter outage should not take the API down.
      logger.warn('rate limiter unavailable', { err });
    }
    return next();
  };
}

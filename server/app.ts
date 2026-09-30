import { Prisma } from '@prisma/client';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { requestId } from 'hono/request-id';
import { LIMITS } from '../shared/constants.js';
import { isProduction } from './env.js';
import { AppError } from './lib/errors.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';
import { loadSession } from './middleware/auth.js';
import { corsMiddleware, originCheck, securityHeaders } from './middleware/security.js';
import { adminRoutes } from './routes/admin.js';
import { authRoutes } from './routes/auth.js';
import { cartRoutes } from './routes/cart.js';
import { categoryRoutes } from './routes/categories.js';
import { favoriteRoutes } from './routes/favorites.js';
import { messageRoutes } from './routes/messages.js';
import { orderRoutes } from './routes/orders.js';
import { productRoutes } from './routes/products.js';
import { reviewRoutes } from './routes/reviews.js';
import { sellerRoutes } from './routes/seller.js';
import { sellerPublicRoutes } from './routes/sellers.js';
import { uploadRoutes } from './routes/uploads.js';
import { userRoutes } from './routes/users.js';
import type { AppEnv } from './types.js';

export function createApp() {
  const app = new Hono<AppEnv>().basePath('/api');

  app.use('*', requestId());
  app.use('*', securityHeaders);
  app.use('*', corsMiddleware());
  app.use('*', originCheck);
  app.use(
    '*',
    bodyLimit({
      maxSize: LIMITS.maxUploadBytes + 64 * 1024,
      onError: (c) =>
        c.json(
          {
            success: false,
            error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request is too large.' },
          },
          413,
        ),
    }),
  );
  app.use('*', loadSession);

  app.get('/health', async (c) => {
    await prisma.$queryRaw`SELECT 1`;
    return c.json({ success: true, data: { status: 'ok', time: new Date().toISOString() } });
  });

  app.route('/auth', authRoutes);
  app.route('/users', userRoutes);
  app.route('/products', productRoutes);
  app.route('/categories', categoryRoutes);
  app.route('/favorites', favoriteRoutes);
  app.route('/cart', cartRoutes);
  app.route('/orders', orderRoutes);
  app.route('/reviews', reviewRoutes);
  app.route('/sellers', sellerPublicRoutes);
  app.route('/seller', sellerRoutes);
  app.route('/messages', messageRoutes);
  app.route('/uploads', uploadRoutes);
  app.route('/admin', adminRoutes);

  app.notFound((c) =>
    c.json(
      { success: false, error: { code: 'ROUTE_NOT_FOUND', message: 'API route not found.' } },
      404,
    ),
  );

  // Centralised error handling → consistent { success:false, error:{code,message} } body.
  app.onError((err, c) => {
    if (err instanceof AppError) {
      return c.json(
        {
          success: false,
          error: {
            code: err.code,
            message: err.message,
            ...(err.details && { details: err.details }),
          },
        },
        err.status,
      );
    }
    if (err instanceof HTTPException) {
      return c.json(
        { success: false, error: { code: 'HTTP_ERROR', message: err.message } },
        err.status,
      );
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2002') {
        return c.json(
          { success: false, error: { code: 'DUPLICATE', message: 'This record already exists.' } },
          409,
        );
      }
      if (err.code === 'P2025') {
        return c.json(
          { success: false, error: { code: 'NOT_FOUND', message: 'Resource not found.' } },
          404,
        );
      }
      if (err.code === 'P2003') {
        return c.json(
          {
            success: false,
            error: { code: 'INVALID_REFERENCE', message: 'A referenced record does not exist.' },
          },
          400,
        );
      }
    }
    // CHECK constraint violations surface as raw DB errors (e.g. negative stock race).
    if (
      err instanceof Prisma.PrismaClientUnknownRequestError &&
      /violates check constraint/.test(err.message)
    ) {
      return c.json(
        {
          success: false,
          error: {
            code: 'CONSTRAINT_VIOLATION',
            message: 'The request conflicts with current data.',
          },
        },
        409,
      );
    }

    logger.error('unhandled error', {
      requestId: c.get('requestId'),
      method: c.req.method,
      path: c.req.path,
      err,
    });
    return c.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Something went wrong on our side. Please try again.',
          // Stack traces are never returned in production.
          ...(!isProduction() && err instanceof Error && { debug: err.message }),
        },
      },
      500,
    );
  });

  return app;
}

export const app = createApp();

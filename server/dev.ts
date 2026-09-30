/**
 * Local development server. In production the same Hono app runs as a
 * Vercel Function (see api/index.ts) — this file is never deployed.
 */
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { app } from './app.js';
import { env } from './env.js';
import { logger } from './lib/logger.js';

env(); // fail fast on bad configuration

const root = new Hono();
// Development storage provider writes to ./uploads.
root.use('/uploads/*', serveStatic({ root: './' }));
root.route('/', app);

const port = Number(process.env.API_PORT ?? 3001);
serve({ fetch: root.fetch, port }, () =>
  logger.info(`MarketHub API listening on http://localhost:${port}/api`),
);

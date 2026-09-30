/**
 * Vercel Function entry point. Every /api/* request is rewritten here
 * (see vercel.json) and handled by the Hono app. Runs on the Node.js runtime
 * because Prisma and bcrypt need Node APIs.
 */
import { handle } from 'hono/vercel';
import { app } from '../server/app.js';

const handler = handle(app);

export const GET = handler;
export const POST = handler;
export const PATCH = handler;
export const PUT = handler;
export const DELETE = handler;
export const OPTIONS = handler;

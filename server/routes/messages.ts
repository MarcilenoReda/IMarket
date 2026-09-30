import { Hono } from 'hono';
import { idParamSchema } from '../../shared/schemas/common.js';
import { sendMessageSchema, startConversationSchema } from '../../shared/schemas/commerce.js';
import { currentUser, requireActive, requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { created, ok } from '../lib/http.js';
import { body, params } from '../lib/validate.js';
import * as messages from '../services/message.service.js';
import type { AppEnv } from '../types.js';

export const messageRoutes = new Hono<AppEnv>();
messageRoutes.use('*', requireAuth);

const sendLimiter = rateLimit({ name: 'messages', limit: 30, windowSec: 60 });

messageRoutes.get('/', async (c) => ok(c, await messages.listConversations(currentUser(c))));
messageRoutes.get('/unread-count', async (c) =>
  ok(c, { count: await messages.unreadCount(currentUser(c)) }),
);

messageRoutes.post('/', requireActive, sendLimiter, async (c) => {
  const { productId, body: text } = await body(c, startConversationSchema);
  return created(c, await messages.startConversation(currentUser(c), productId, text));
});

messageRoutes.get('/:id', async (c) => {
  const { id } = params(c, idParamSchema);
  return ok(c, await messages.getMessages(currentUser(c), id));
});

messageRoutes.post('/:id', requireActive, sendLimiter, async (c) => {
  const { id } = params(c, idParamSchema);
  const { body: text } = await body(c, sendMessageSchema);
  return created(c, await messages.sendMessage(currentUser(c), id, text));
});

import { Hono } from 'hono';
import { ALLOWED_IMAGE_TYPES, LIMITS } from '../../shared/constants.js';
import { requireActive, requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { AppError, Errors } from '../lib/errors.js';
import { created, ok } from '../lib/http.js';
import { getStorage } from '../services/storage/index.js';
import type { AppEnv } from '../types.js';

export const uploadRoutes = new Hono<AppEnv>();

/** Magic-byte sniffing — never trust the client-declared MIME type alone. */
function sniffImageType(bytes: Uint8Array): string | null {
  const b = bytes;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (
    b[0] === 0x52 &&
    b[1] === 0x49 &&
    b[2] === 0x46 &&
    b[3] === 0x46 &&
    b[8] === 0x57 &&
    b[9] === 0x45 &&
    b[10] === 0x42 &&
    b[11] === 0x50
  )
    return 'image/webp';
  const ftyp = String.fromCharCode(...b.slice(4, 12));
  if (ftyp.startsWith('ftypavif') || ftyp.startsWith('ftypavis')) return 'image/avif';
  return null;
}

uploadRoutes.get('/config', (c) => {
  const storage = getStorage();
  return ok(c, {
    enabled: Boolean(storage),
    provider: storage?.name ?? null,
    maxBytes: LIMITS.maxUploadBytes,
    types: ALLOWED_IMAGE_TYPES,
  });
});

uploadRoutes.post(
  '/',
  requireAuth,
  requireActive,
  rateLimit({ name: 'upload', limit: 30, windowSec: 60 }),
  async (c) => {
    const storage = getStorage();
    if (!storage) {
      throw Errors.unavailable(
        'Image uploads are not configured on this deployment. Paste an image URL instead.',
        'UPLOADS_DISABLED',
      );
    }
    const form = await c.req.formData().catch(() => null);
    const file = form?.get('file');
    if (!file || typeof file === 'string')
      throw Errors.validation({ file: ['Choose an image to upload.'] });
    if (file.size > LIMITS.maxUploadBytes) {
      throw new AppError(
        413,
        'FILE_TOO_LARGE',
        `Images must be ${LIMITS.maxUploadBytes / 1024 / 1024} MB or smaller.`,
      );
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffImageType(bytes);
    if (!type || !(ALLOWED_IMAGE_TYPES as readonly string[]).includes(type)) {
      throw Errors.validation({ file: ['Only JPEG, PNG, WebP or AVIF images are allowed.'] });
    }
    const stored = await storage.upload({
      bytes,
      contentType: type,
      filename: file.name || 'upload',
    });
    return created(c, stored);
  },
);

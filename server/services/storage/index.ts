import { createHash, randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { env } from '../../env.js';
import { Errors } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';

export interface StoredObject {
  url: string;
  storageKey: string;
  provider: string;
}

/**
 * Object-storage abstraction. Only URLs + provider keys are persisted in
 * PostgreSQL — never image bytes. Add UploadThing / Supabase / S3 by
 * implementing this interface and registering it in `getStorage()`.
 */
export interface StorageProvider {
  readonly name: string;
  upload(file: {
    bytes: Uint8Array<ArrayBuffer>;
    contentType: string;
    filename: string;
  }): Promise<StoredObject>;
  remove(storageKey: string): Promise<void>;
}

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

export const LOCAL_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

/** Development-only: writes files to ./uploads (served by server/dev.ts). */
class LocalStorage implements StorageProvider {
  readonly name = 'local';
  async upload(file: { bytes: Uint8Array<ArrayBuffer>; contentType: string }) {
    await mkdir(LOCAL_UPLOAD_DIR, { recursive: true });
    const key = `${randomUUID()}.${EXT[file.contentType] ?? 'bin'}`;
    await writeFile(path.join(LOCAL_UPLOAD_DIR, key), file.bytes);
    return { url: `/uploads/${key}`, storageKey: key, provider: this.name };
  }
  async remove(storageKey: string) {
    if (!/^[\w-]+\.\w+$/.test(storageKey)) return; // never allow path traversal
    await unlink(path.join(LOCAL_UPLOAD_DIR, storageKey)).catch(() => undefined);
  }
}

/** Cloudinary via its signed REST API (no SDK needed, works in serverless). */
class CloudinaryStorage implements StorageProvider {
  readonly name = 'cloudinary';
  constructor(
    private cloud: string,
    private key: string,
    private secret: string,
    private folder: string,
  ) {}

  private sign(params: Record<string, string>) {
    const toSign = Object.keys(params)
      .sort()
      .map((k) => `${k}=${params[k]}`)
      .join('&');
    return createHash('sha1')
      .update(toSign + this.secret)
      .digest('hex');
  }

  async upload(file: { bytes: Uint8Array<ArrayBuffer>; contentType: string; filename: string }) {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const params = { folder: this.folder, timestamp };
    const form = new FormData();
    form.append('file', new Blob([file.bytes], { type: file.contentType }), file.filename);
    form.append('api_key', this.key);
    form.append('timestamp', timestamp);
    form.append('folder', this.folder);
    form.append('signature', this.sign(params));
    const res = await fetch(`https://api.cloudinary.com/v1_1/${this.cloud}/image/upload`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) {
      logger.error('cloudinary upload failed', { status: res.status, body: await res.text() });
      throw Errors.unavailable('Image upload failed. Please try again.', 'UPLOAD_FAILED');
    }
    const json = (await res.json()) as { secure_url: string; public_id: string };
    return { url: json.secure_url, storageKey: json.public_id, provider: this.name };
  }

  async remove(storageKey: string) {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const params = { public_id: storageKey, timestamp };
    const form = new FormData();
    form.append('public_id', storageKey);
    form.append('api_key', this.key);
    form.append('timestamp', timestamp);
    form.append('signature', this.sign(params));
    await fetch(`https://api.cloudinary.com/v1_1/${this.cloud}/image/destroy`, {
      method: 'POST',
      body: form,
    }).catch((err) => logger.warn('cloudinary delete failed', { err }));
  }
}

let instance: StorageProvider | null | undefined;

export function getStorage(): StorageProvider | null {
  if (instance !== undefined) return instance;
  const e = env();
  if (e.STORAGE_PROVIDER === 'cloudinary') {
    if (!e.CLOUDINARY_CLOUD_NAME || !e.CLOUDINARY_API_KEY || !e.CLOUDINARY_API_SECRET) {
      logger.warn('STORAGE_PROVIDER=cloudinary but credentials are missing; uploads disabled');
      instance = null;
    } else {
      instance = new CloudinaryStorage(
        e.CLOUDINARY_CLOUD_NAME,
        e.CLOUDINARY_API_KEY,
        e.CLOUDINARY_API_SECRET,
        e.CLOUDINARY_FOLDER,
      );
    }
  } else if (e.STORAGE_PROVIDER === 'local') {
    instance = new LocalStorage();
  } else {
    instance = null;
  }
  return instance;
}

/** Best-effort cleanup of objects no longer referenced by any ProductImage. */
export async function removeStoredImages(
  images: { provider: string; storageKey: string | null }[],
) {
  const storage = getStorage();
  if (!storage) return;
  await Promise.all(
    images
      .filter((i) => i.storageKey && i.provider === storage.name)
      .map((i) => storage.remove(i.storageKey!).catch(() => undefined)),
  );
}

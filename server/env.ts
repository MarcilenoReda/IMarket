import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  AUTH_SECRET: z.string().min(32, 'AUTH_SECRET must be at least 32 characters'),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  APP_URL: z.string().url().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().optional().default(''),
  STORAGE_PROVIDER: z.enum(['local', 'cloudinary', 'none']).default('none'),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_FOLDER: z.string().optional().default('markethub'),
  EMAIL_PROVIDER: z.enum(['console']).default('console'),
  EXPOSE_DEV_RESET_LINKS: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  VERCEL: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

/** Validated, lazily-parsed environment. Fails fast with a readable message. */
export function env(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  • ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const value = parsed.data;
  // Never leak reset links through the API in production, whatever the flag says.
  if (value.NODE_ENV === 'production') value.EXPOSE_DEV_RESET_LINKS = false;
  // Local disk is not persistent on Vercel — refuse to use it there.
  if (value.VERCEL && value.STORAGE_PROVIDER === 'local') value.STORAGE_PROVIDER = 'none';
  cached = value;
  return value;
}

export const isProduction = () => env().NODE_ENV === 'production';

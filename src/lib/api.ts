import type { ApiErrorBody, PageMeta } from '@shared/types';

/** Error thrown for any non-2xx API response or network failure. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
  get isNetwork() {
    return this.status === 0;
  }
}

type Query = Record<string, string | number | boolean | undefined | null | string[]>;

export function toSearchParams(query?: Query) {
  const params = new URLSearchParams();
  if (!query) return params;
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) value.forEach((v) => params.append(key, v));
    else params.set(key, String(value));
  }
  return params;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
}

type Listener = (err: ApiError) => void;
const unauthorizedListeners = new Set<Listener>();
/** Lets the auth layer react to expired sessions globally. */
export const onUnauthorized = (fn: Listener) => {
  unauthorizedListeners.add(fn);
  return () => {
    unauthorizedListeners.delete(fn);
  };
};

async function raw<T>(
  path: string,
  opts: RequestOptions = {},
): Promise<{ data: T; meta?: PageMeta; extra: Record<string, unknown> }> {
  const qs = toSearchParams(opts.query).toString();
  const url = `/api${path}${qs ? `?${qs}` : ''}`;
  const isForm = opts.body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? 'GET',
      credentials: 'same-origin',
      headers: opts.body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body:
        opts.body === undefined
          ? undefined
          : isForm
            ? (opts.body as FormData)
            : JSON.stringify(opts.body),
      signal: opts.signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Could not reach MarketHub. Check your connection and try again.',
    );
  }

  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // non-JSON (e.g. proxy error page)
  }

  if (!res.ok) {
    const body = json as ApiErrorBody | null;
    const error = new ApiError(
      res.status,
      body?.error?.code ?? 'HTTP_ERROR',
      body?.error?.message ?? 'Something went wrong. Please try again.',
      body?.error?.details,
    );
    if (res.status === 401) unauthorizedListeners.forEach((fn) => fn(error));
    throw error;
  }
  const { data, meta, success: _s, ...extra } = json as { data: T; meta?: PageMeta; success: true };
  return { data, meta, extra };
}

export const api = {
  get: async <T>(path: string, query?: Query, signal?: AbortSignal) =>
    (await raw<T>(path, { query, signal })).data,
  page: async <T>(path: string, query?: Query, signal?: AbortSignal) => {
    const r = await raw<T[]>(path, { query, signal });
    return { items: r.data, meta: r.meta!, extra: r.extra };
  },
  post: async <T>(path: string, body?: unknown) =>
    (await raw<T>(path, { method: 'POST', body: body ?? {} })).data,
  patch: async <T>(path: string, body?: unknown) =>
    (await raw<T>(path, { method: 'PATCH', body: body ?? {} })).data,
  delete: async <T>(path: string) => (await raw<T>(path, { method: 'DELETE' })).data,
  upload: async <T>(path: string, form: FormData) =>
    (await raw<T>(path, { method: 'POST', body: form })).data,
};

/** Human message for any thrown value. */
export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.') {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return fallback;
  return fallback;
}

import type { Context } from 'hono';
import type { ZodError, ZodTypeAny, z } from 'zod';
import { AppError, Errors } from './errors.js';

export function zodDetails(error: ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_root';
    (details[key] ??= []).push(issue.message);
  }
  return details;
}

function parse<S extends ZodTypeAny>(schema: S, input: unknown, status: 400 | 422): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const details = zodDetails(result.error);
    if (status === 400) {
      throw new AppError(400, 'INVALID_REQUEST', 'The request parameters are invalid.', details);
    }
    throw Errors.validation(details);
  }
  return result.data;
}

/** Parse & validate a JSON body (422 on invalid content, 400 on malformed JSON). */
export async function body<S extends ZodTypeAny>(c: Context, schema: S): Promise<z.infer<S>> {
  let json: unknown;
  try {
    json = await c.req.json();
  } catch {
    throw Errors.badRequest('Request body must be valid JSON.', 'INVALID_JSON');
  }
  return parse(schema, json, 422);
}

/** Query strings support repeated keys (?condition=NEW&condition=GOOD). */
export function query<S extends ZodTypeAny>(c: Context, schema: S): z.infer<S> {
  const raw = c.req.queries();
  const flat: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(raw)) flat[k] = v.length === 1 ? v[0]! : v;
  return parse(schema, flat, 400);
}

export function params<S extends ZodTypeAny>(c: Context, schema: S): z.infer<S> {
  return parse(schema, c.req.param(), 400);
}

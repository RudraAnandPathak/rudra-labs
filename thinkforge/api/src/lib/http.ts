import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { z } from 'zod';

export class ApiError extends Error {
  constructor(
    public status: ContentfulStatusCode,
    public code: string,
    message: string,
    public details?: unknown,
    public headers?: Record<string, string>,
  ) {
    super(message);
  }
}

export const notFound = (what = 'Resource') => new ApiError(404, 'not_found', `${what} not found.`);

function zodIssues(error: z.ZodError) {
  return error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
}

export async function parseJson<S extends z.ZodTypeAny>(c: Context, schema: S): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    throw new ApiError(400, 'invalid_json', 'Request body must be valid JSON.');
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ApiError(400, 'validation_error', 'Some fields are invalid.', zodIssues(result.error));
  }
  return result.data;
}

export function parseQuery<S extends z.ZodTypeAny>(c: Context, schema: S): z.infer<S> {
  const result = schema.safeParse(c.req.query());
  if (!result.success) {
    throw new ApiError(400, 'validation_error', 'Some query parameters are invalid.', zodIssues(result.error));
  }
  return result.data;
}

/** Parse a positive integer path parameter, rejecting anything else. */
export function intParam(value: string | undefined, name = 'id'): number {
  if (!value || !/^\d{1,9}$/.test(value)) throw new ApiError(400, 'invalid_param', `Invalid ${name}.`);
  const n = Number(value);
  if (n < 1) throw new ApiError(400, 'invalid_param', `Invalid ${name}.`);
  return n;
}

export function clientIp(c: Context): string {
  return c.req.header('CF-Connecting-IP') ?? c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ?? 'local';
}

export const nowIso = () => new Date().toISOString();

import type { ZodType } from "zod";
import type { Env } from "./env";
import { handle, HttpError, json, methodNotAllowed, readBody } from "./http";
import { rateLimit } from "./ratelimit";
import { InputError } from "../../lib/errors";

/** Builds a POST handler for a deterministic calculator: validate, rate-limit, compute, return. Engine input errors become 422. */
export function calcRoute<T>(bucket: string, schema: ZodType<T>, run: (input: T) => unknown, limit = 120): { onRequestPost: PagesFunction<Env>; onRequest: PagesFunction<Env> } {
  return {
    onRequestPost: handle(async ({ request, env }) => {
      await rateLimit(env, request, bucket, limit, 600);
      const body = await readBody(request, schema, 64 * 1024);
      try {
        return json({ ok: true, result: run(body) });
      } catch (e) {
        if (e instanceof HttpError) throw e;
        if (e instanceof InputError) throw new HttpError(422, "invalid_input", e.field ? `${e.field}: ${e.message}` : e.message);
        // Area helpers throw plain RangeErrors with these codes.
        if (e instanceof RangeError && e.message === "custom_bigha_required") throw new HttpError(422, "invalid_input", "Enter the size of one bigha in square metres.");
        if (e instanceof RangeError && e.message === "area_must_be_positive") throw new HttpError(422, "invalid_input", "Area must be more than zero.");
        throw e;
      }
    }),
    onRequest: async () => methodNotAllowed("POST"),
  };
}

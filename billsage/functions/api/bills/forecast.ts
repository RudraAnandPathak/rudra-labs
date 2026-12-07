import type { Env } from "../../_lib/env";
import { handle, json, methodNotAllowed, readBody } from "../../_lib/http";
import { rateLimit } from "../../_lib/ratelimit";
import { ForecastRequest } from "../../_lib/schemas";
import { forecastNext } from "../../../lib/forecast";
import { analyze, filterPoints, toPoints } from "../../../lib/analytics";

export const onRequestPost: PagesFunction<Env> = handle(async ({ request, env }) => {
  const body = await readBody(request, ForecastRequest, 600_000);
  await rateLimit(env, request, "calc", 240, 600);
  const points = filterPoints(toPoints(body.history), { utility: body.utility });
  return json({ ok: true, forecast: forecastNext(points, { tariff: body.tariff ?? null, sanctionedLoadKw: body.sanctionedLoadKw ?? null }), analytics: analyze(points), pointsUsed: points.length });
});
export const onRequest: PagesFunction<Env> = async () => methodNotAllowed("POST");

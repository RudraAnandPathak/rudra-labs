import { cached, errorResponse, json, type Env } from "../../../server/http";
import { co2Daily } from "../../../server/live";

export const onRequestGet: PagesFunction<Env> = async ({ request, waitUntil }) => {
  try { return await cached(request, "co2-daily", 6 * 3600, async () => json(await co2Daily()), waitUntil); }
  catch (e) { return errorResponse(e); }
};

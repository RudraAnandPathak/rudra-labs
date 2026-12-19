import { cached, errorResponse, json, type Env } from "../../../server/http";
import { apodToday } from "../../../server/space";

/** GET /api/space/apod – today's NASA Astronomy Picture of the Day (no key needed). */
export const onRequestGet: PagesFunction<Env> = async ({ request, waitUntil }) => {
  try { return await cached(request, "space-apod", 3 * 3600, async () => json(await apodToday()), waitUntil); }
  catch (e) { return errorResponse(e); }
};

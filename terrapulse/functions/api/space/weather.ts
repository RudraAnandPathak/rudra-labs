import { cached, errorResponse, json, type Env } from "../../../server/http";
import { spaceWeather } from "../../../server/space";

/** GET /api/space/weather – planetary K index (last 7 days) and NOAA space weather scales. */
export const onRequestGet: PagesFunction<Env> = async ({ request, waitUntil }) => {
  try { return await cached(request, "space-weather", 30 * 60, async () => json(await spaceWeather()), waitUntil); }
  catch (e) { return errorResponse(e); }
};

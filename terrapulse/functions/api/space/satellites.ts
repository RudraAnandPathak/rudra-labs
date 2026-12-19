import { cached, errorResponse, json, type Env } from "../../../server/http";
import { satellites } from "../../../server/space";

/** GET /api/space/satellites – orbital elements for the ISS and Earth-observing satellites (CelesTrak; cached 2 h per their usage policy). */
export const onRequestGet: PagesFunction<Env> = async ({ request, waitUntil }) => {
  try { return await cached(request, "space-satellites", 2 * 3600, async () => json(await satellites()), waitUntil); }
  catch (e) { return errorResponse(e); }
};

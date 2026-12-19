import { cached, errorResponse, json, type Env } from "../../../server/http";
import { satellites } from "../../../server/space";

/** GET /api/space/satellites – orbital elements for the ISS and Earth-observing satellites (CelesTrak; cached 2 h per their usage policy).
 *  A reply built from the saved snapshot is sent as 203 so it is not cached and the next visit tries CelesTrak again. */
export const onRequestGet: PagesFunction<Env> = async ({ request, waitUntil }) => {
  try {
    return await cached(request, "space-satellites", 2 * 3600, async () => {
      const r = await satellites();
      return json(r, r.live ? 200 : 203);
    }, waitUntil);
  } catch (e) { return errorResponse(e); }
};

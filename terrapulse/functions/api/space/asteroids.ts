import { cached, errorResponse, json, type Env } from "../../../server/http";
import { asteroidWeek } from "../../../server/space";

/** GET /api/space/asteroids – asteroid close approaches for the next 7 days (NASA NeoWs). Optional secret: NASA_API_KEY. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const day = new Date().toISOString().slice(0, 10);
  try { return await cached(request, `space-asteroids-${day}`, 6 * 3600, async () => json(await asteroidWeek(env.NASA_API_KEY)), waitUntil); }
  catch (e) { return errorResponse(e); }
};

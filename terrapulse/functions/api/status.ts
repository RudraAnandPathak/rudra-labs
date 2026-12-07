import { cached, errorResponse, json, type Env } from "../../server/http";
import { runStatus } from "../../server/status";

export const onRequestGet: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  try { return await cached(request, "status", 300, async () => json(await runStatus(env)), waitUntil); }
  catch (e) { return errorResponse(e); }
};

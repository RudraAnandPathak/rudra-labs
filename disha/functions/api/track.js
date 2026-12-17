import { readJson, json } from "../_lib/http.js";
import { track } from "../_lib/track.js";

// POST /api/track  { e: "page_view", s: "boards", p: "/boards/" }
export async function onRequestPost({ request, env }) {
  try {
    const body = await readJson(request, 2000);
    track(env, request, String(body.e || ""), String(body.s || "other"), String(body.p || ""));
  } catch {}
  return new Response(null, { status: 204 });
}

export function onRequestGet() {
  return json({ ok: true });
}

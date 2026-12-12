// GET  /api/nothing            -> { count } times humanity has done Nothing
// POST /api/nothing { clicks } -> adds a batch of clicks (the page sends at most one batch per 30 s)

const KEY = "nothing:count";

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extra },
  });
}

async function readCount(kv) {
  const v = Number(await kv.get(KEY));
  return Number.isFinite(v) ? v : 0;
}

export async function onRequest({ request, env }) {
  const kv = env.IITR_KV;
  if (!kv) return json({ count: null, error: "Counter offline. Nothing is still being done." }, 503);

  if (request.method === "GET") {
    return json({ count: await readCount(kv) }, 200, { "cache-control": "public, max-age=10" });
  }
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let clicks = 1;
  try {
    clicks = Math.floor(Number((await request.json()).clicks));
  } catch {}
  if (!Number.isFinite(clicks) || clicks < 1) clicks = 1;
  clicks = Math.min(clicks, 50); // nobody does that much Nothing in 30 seconds

  const count = (await readCount(kv)) + clicks;
  try {
    await kv.put(KEY, String(count));
  } catch {
    // Daily write limit reached or same-key write too fast: Nothing was recorded, which is on brand.
    return json({ count: count - clicks, recorded: false });
  }
  return json({ count, recorded: true });
}

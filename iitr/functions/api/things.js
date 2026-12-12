// GET  /api/things            -> the Repository of Documented Things (newest first, max 100)
// POST /api/things { thing, score, category, researcher } -> documents a new thing
// Storage: one KV key holding a JSON array (1 read per page view, 1 write per submission).

const KEY = "things:recent";
const MAX_ITEMS = 100;
const CATEGORIES = [
  "Definitely a Thing",
  "Possibly a Thing",
  "Formerly a Thing",
  "Nothing",
  "Things Claude Thinks Are Things But Aren't",
];

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extra },
  });
}

function clean(raw, max) {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}

async function readList(kv) {
  try {
    const list = await kv.get(KEY, "json");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function onRequest({ request, env }) {
  const kv = env.IITR_KV;
  if (!kv) {
    return json({ error: "Repository offline: KV binding IITR_KV is not configured.", things: [] }, 503);
  }

  if (request.method === "GET") {
    const things = await readList(kv);
    return json({ things }, 200, { "cache-control": "public, max-age=15" });
  }

  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const thing = clean(body.thing, 60);
  const researcher = clean(body.researcher, 40) || "Anonymous Thingologist";
  const category = CATEGORIES.includes(body.category) ? body.category : "Possibly a Thing";
  const score = Math.max(0, Math.min(100, Number(body.score) || 0));

  if (!thing) return json({ error: "A nameless thing cannot be documented (yet)." }, 400);
  if (/(https?:\/\/|www\.|\.com\b|\.in\b)/i.test(thing + " " + researcher)) {
    return json({ error: "Links are not things. Submission rejected by the Department of Deputy Affairs." }, 400);
  }

  const list = await readList(kv);
  const entry = {
    id: crypto.randomUUID(),
    thing,
    researcher,
    category,
    score: Math.round(score * 10) / 10,
    at: new Date().toISOString(),
  };
  const next = [entry, ...list].slice(0, MAX_ITEMS);

  try {
    await kv.put(KEY, JSON.stringify(next));
  } catch {
    // Free-plan KV allows 1,000 writes a day. Past that, the thing is acknowledged but not stored.
    return json({ error: "The Repository is full of Nothing for today. Try again tomorrow.", entry }, 503);
  }
  return json({ entry, things: next }, 201);
}

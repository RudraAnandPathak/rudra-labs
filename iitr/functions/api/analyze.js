// POST /api/analyze  { thing, score, category }
// Returns a mock-serious research abstract from Gemini, or an offline one if Gemini is unavailable.

const FALLBACK_MODEL = "gemini-2.5-flash";
const MAX_THING = 60;
const hits = new Map(); // light per-isolate rate limit (best effort only)

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 8;
}

function cleanThing(raw) {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_THING);
}

function offlineAbstract(thing, score, category) {
  return (
    `This study investigates "${thing}" using the IITR Thingness Protocol (v0.0). ` +
    `Across zero trials and a budget of ₹0, the subject achieved a thingness score of ${score}%, ` +
    `placing it firmly in the category "${category}". ` +
    `Our findings suggest that ${thing} is, at minimum, not nothing, and at maximum, a thing. ` +
    `Further research is recommended but cannot be funded. ` +
    `(The AI Thing Analyzer is resting; this abstract was produced by the Department of Applied Thingology.)`
  );
}

async function callGemini(apiKey, model, prompt, signal) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{
          text:
            "You are the AI Thing Analyzer of the International Institute of Thing Research (IITR), a joke institute " +
            "with a budget of zero rupees whose official research output is Nothing. Write a single mock-serious academic " +
            "abstract (80 to 120 words) about the thing the user names. Use formal academic tone for comic effect, " +
            "cite the IITR Fundamental Laws where useful (1: A thing is a thing because it is a thing. 2: A thing is a thing " +
            "because it is not nothing. 3: Dinner is dinner, and it outranks everything). Keep it friendly and suitable for " +
            "school students. Never insult real people. If the thing is offensive or unsafe, politely classify it as " +
            "'outside the jurisdiction of Applied Thingology' instead. Plain text only, no markdown, no title.",
        }],
      },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    }),
  });
  if (!res.ok) {
    const err = new Error(`Gemini ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const text = (data?.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text || "")
    .join("")
    .trim();
  if (!text) throw new Error("Empty Gemini response");
  return text.slice(0, 1200);
}

export async function onRequest({ request, env }) {
  if (request.method !== "POST") {
    return json({ error: "Use POST. GET requests are classified as Nothing." }, 405);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const thing = cleanThing(body.thing);
  if (!thing) return json({ error: "Name a thing first. Even Nothing has a name." }, 400);
  const score = Math.max(0, Math.min(100, Number(body.score) || 0)).toFixed(1);
  const category = cleanThing(String(body.category || "Unclassified"));

  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (rateLimited(ip)) {
    return json({ abstract: offlineAbstract(thing, score, category), source: "offline", note: "rate-limited" });
  }

  if (!env.GEMINI_API_KEY) {
    return json({ abstract: offlineAbstract(thing, score, category), source: "offline" });
  }

  const prompt = `Thing: "${thing}". Thingness score: ${score}%. Classification: ${category}.`;
  const models = [env.GEMINI_MODEL || "gemini-3.5-flash-lite", FALLBACK_MODEL].filter(
    (m, i, a) => a.indexOf(m) === i
  );

  for (const model of models) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12_000);
    try {
      const abstract = await callGemini(env.GEMINI_API_KEY, model, prompt, ctrl.signal);
      return json({ abstract, source: "gemini", model });
    } catch (e) {
      // 404/400 can mean the model name is unavailable: try the next one. Anything else: go offline.
      if (!(e.status === 404 || e.status === 400)) break;
    } finally {
      clearTimeout(timer);
    }
  }
  return json({ abstract: offlineAbstract(thing, score, category), source: "offline" });
}

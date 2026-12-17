import { json, bad, readJson, softLimit, loadAsset } from "../../_lib/http.js";
import { geminiJson } from "../../_lib/gemini.js";
import { track } from "../../_lib/track.js";

const CACHE_VERSION = "v1";
const CACHE_SECONDS = 7 * 24 * 3600;

const SYSTEM = `You are an experienced CBSE board examiner and senior teacher.
You help students prepare for the CBSE board exam. You know the NCERT syllabus and the CBSE question-paper design well.
Rules:
- Base everything on the chapter topics given. Never claim to know the real upcoming paper; there is no leak and you must not imply one.
- Prefer concepts that CBSE has asked repeatedly in board papers and sample papers, and say so in general terms ("frequently asked", "classic board question") without inventing specific years or statistics.
- Write clear, simple English for a 15–17 year old Indian student.
- Return ONLY valid JSON matching the requested shape.`;

// POST /api/boards/likely  { subjectId, chapter }
export async function onRequestPost({ request, env, waitUntil }) {
  let body;
  try {
    body = await readJson(request);
  } catch (e) {
    return bad(e.message);
  }
  const subjectId = String(body.subjectId || "");
  const chapterName = String(body.chapter || "");
  if (!/^c1[02]-[a-z]+$/.test(subjectId)) return bad("Unknown subject.");

  const subject = await loadAsset(env, request, `/data/cbse/${subjectId}.json`);
  if (!subject) return bad("Unknown subject.", 404);
  let unit, chapter;
  for (const u of subject.units) for (const c of u.chapters) if (c.name === chapterName) { unit = u; chapter = c; }
  if (!chapter) return bad("Unknown chapter.", 404);

  // Same chapter → same answer for everyone for a week: saves Gemini quota and is instant.
  const cacheKey = new Request(`https://cache.disha.internal/likely/${CACHE_VERSION}/${subjectId}/${encodeURIComponent(chapterName)}`);
  const cache = caches.default;
  const hit = await cache.match(cacheKey);
  if (hit) {
    track(env, request, "ai_likely_cached", "boards", subjectId);
    const data = await hit.json();
    return json({ ok: true, cached: true, ...data });
  }

  if (!(await softLimit(request, "likely", 30, 3600))) {
    return bad("You've asked for a lot of chapters this hour. Please try again a little later.", 429);
  }

  const patternText = subject.pattern.map((p) => `Section ${p.section}: ${p.count} × ${p.marks} mark(s) — ${p.type}`).join("\n");
  const prompt = `Class ${subject.class} · ${subject.name} (CBSE ${subject.code}), theory ${subject.theory} marks.
Unit: ${unit.name} (${unit.marks} marks for the whole unit${unit.chapters.length > 1 ? `, shared by ${unit.chapters.length} chapters` : ""}).
Chapter: ${chapter.name}
Syllabus topics: ${chapter.topics.join("; ")}
Paper design:
${patternText}

Return JSON with exactly this shape:
{
  "overview": "2–3 sentences: how this chapter is usually examined and how much it matters",
  "highYield": [ { "topic": "...", "why": "one sentence", "likelyAs": "e.g. 3-mark derivation / MCQ / case-based" } ],
  "questionTypes": [ { "type": "e.g. Numerical, Derivation, Diagram, Reasoning, Assertion–Reason", "tip": "how to score full marks" } ],
  "practiceQuestions": [ { "question": "an original practice question in board style", "marks": 1, "section": "A" } ],
  "mistakes": [ "common mistake that loses marks" ],
  "lastMinute": [ "formula, definition, diagram or fact to revise the night before" ]
}
Give 4–6 highYield items, 3–4 questionTypes, 5 practiceQuestions covering different sections, 3–5 mistakes and 4–6 lastMinute items.`;

  const ai = await geminiJson(env, { system: SYSTEM, prompt, temperature: 0.3, maxOutputTokens: 6000 });
  if (!ai.ok) {
    console.error("gemini likely failed:", ai.error);
    track(env, request, "ai_likely_fail", "boards", subjectId);
    return json({ ok: false, error: "The AI is busy right now. The blueprint and planner still work — please try this chapter again in a minute." }, 503);
  }

  const payload = { subjectId, chapter: chapterName, generatedAt: new Date().toISOString(), result: sanitize(ai.data) };
  const store = cache.put(cacheKey, new Response(JSON.stringify(payload), { headers: { "content-type": "application/json", "cache-control": `max-age=${CACHE_SECONDS}` } }));
  if (waitUntil) waitUntil(store); else await store;
  track(env, request, "ai_likely_ok", "boards", subjectId);
  return json({ ok: true, cached: false, ...payload });
}

function arr(x, n) {
  return Array.isArray(x) ? x.slice(0, n) : [];
}
const str = (x, n = 600) => (typeof x === "string" ? x.slice(0, n) : "");

function sanitize(d) {
  return {
    overview: str(d.overview, 800),
    highYield: arr(d.highYield, 8).map((h) => ({ topic: str(h.topic, 160), why: str(h.why, 300), likelyAs: str(h.likelyAs, 120) })),
    questionTypes: arr(d.questionTypes, 6).map((q) => ({ type: str(q.type, 80), tip: str(q.tip, 300) })),
    practiceQuestions: arr(d.practiceQuestions, 8).map((q) => ({ question: str(q.question, 600), marks: Number(q.marks) || null, section: str(q.section, 4) })),
    mistakes: arr(d.mistakes, 8).map((m) => str(m, 300)),
    lastMinute: arr(d.lastMinute, 8).map((m) => str(m, 300)),
  };
}

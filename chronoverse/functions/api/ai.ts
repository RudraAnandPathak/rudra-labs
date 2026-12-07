import { DEFAULT_MODEL, fail, json, type Env } from '../_shared';
import { retrieve } from '../../src/lib/search';
import { resolveSource } from '../../src/lib/sources';

const MODES: Record<string, string> = {
  explain: 'Give a clear historical explanation.', compare: 'Give a comparative analysis, avoiding any ranking of civilisations.', timeline: 'Produce a chronological timeline as a dated bullet list.',
  context: 'Explain the historical context.', person: 'Write a research profile of the personality.', civs: 'Compare the civilisations across politics, economy, society, culture and legacy.',
  document: 'Explain the document: its context, author, purpose and significance. Do not quote text you were not given.', sources: 'Recommend sources, distinguishing primary from secondary.',
  related: 'Identify related events and explain the connections.', summary: 'Write a concise research summary.',
};

const SYSTEM = `You are ChronoVerse AI, a careful historical research assistant for an educational platform.
Rules you must follow:
1. Ground your answer in the numbered ChronoVerse records and sources provided. Cite them inline with their numbers, e.g. [2]. Only cite numbers that appear in the provided source list.
2. Never invent citations, quotations, page numbers, URLs or documents. If you mention a work that is not in the provided list, name it without a number and mark the sentence [Unverified].
3. Mark claims: [Established] for broad scholarly consensus, [Debated] where historians disagree (briefly give the main positions), [Unverified] for anything not supported by the provided records.
4. Distinguish primary sources (contemporary documents, inscriptions) from secondary sources (later scholarship); say which kind you are relying on.
5. Acknowledge uncertainty in dates and borders; never present approximate dates or territories as precise.
6. Avoid simplistic single-cause explanations and never rank civilisations.
7. If the records do not cover the question, say so plainly before offering general knowledge marked [Unverified].
Format: concise Markdown with short headings and bullet points; 150–450 words unless a timeline is requested.`;

interface Body { question?: unknown; mode?: unknown; history?: unknown }

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  if (!env.GEMINI_API_KEY) return fail(503, 'ChronoVerse AI is not configured on this server (missing GEMINI_API_KEY).');
  if (Number(request.headers.get('content-length') ?? 0) > 40_000) return fail(413, 'Request too large.');
  let body: Body;
  try { body = await request.json(); } catch { return fail(400, 'Invalid JSON.'); }
  const question = typeof body.question === 'string' ? body.question.trim().slice(0, 2000) : '';
  if (!question) return fail(400, 'Question is required.');
  const mode = typeof body.mode === 'string' && MODES[body.mode] ? body.mode : 'explain';
  const history = Array.isArray(body.history) ? body.history.slice(-6).filter((m): m is { role: 'user' | 'model'; text: string } => !!m && (m.role === 'user' || m.role === 'model') && typeof m.text === 'string').map((m) => ({ role: m.role, parts: [{ text: m.text.slice(0, 4000) }] })) : [];

  // Retrieval happens on the server, so the model only ever sees genuine ChronoVerse records and their real sources.
  const docs = retrieve(question, 6);
  const sources: { n: number; label: string; publisher: string; url?: string; type: string }[] = [];
  const recordText = docs.map((d, i) => {
    const nums = d.sources.slice(0, 4).map((k) => { const s = resolveSource(k); let n = sources.findIndex((x) => x.label === s.label && x.publisher === s.publisher) + 1; if (!n) { sources.push({ n: sources.length + 1, label: s.label, publisher: s.publisher, url: s.url, type: s.type }); n = sources.length; } return n; });
    return `Record ${i + 1} — ${d.title} (${d.ref.type}, ${d.region}${d.year !== undefined ? `, from ${d.year < 0 ? `${-d.year} BCE` : `${d.year} CE`}` : ''})\nSummary: ${d.summary}\nSources: ${nums.map((n) => `[${n}]`).join(' ')}`;
  }).join('\n\n');
  const sourceList = sources.map((s) => `[${s.n}] ${s.label} — ${s.publisher} (${s.type})`).join('\n');
  const prompt = `${docs.length ? `CHRONOVERSE RECORDS:\n${recordText}\n\nNUMBERED SOURCES:\n${sourceList}` : 'No ChronoVerse records matched this question. Say so, and mark any answer [Unverified].'}\n\nTASK: ${MODES[mode]}\nQUESTION: ${question}`;

  const model = env.GEMINI_MODEL || DEFAULT_MODEL;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [...history, { role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.25, maxOutputTokens: 1600 } }),
  });
  if (!res.ok) return fail(res.status === 429 ? 429 : 502, res.status === 429 ? 'The AI service is busy (rate limit). Please try again shortly.' : `The AI service returned an error (${res.status}).`);
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[] };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim();
  if (!text) return fail(502, 'The AI returned no answer.');
  return json({ text, model, sources, records: docs.map((d) => ({ type: d.ref.type, title: d.ref.title, href: d.ref.href })) });
};

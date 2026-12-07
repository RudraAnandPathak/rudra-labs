import type { AiRunner, AskResponse, Chunk, Citation } from './types';
import { Index, MIN_COVERAGE, MIN_SCORE, type Scored } from './retrieval';

export const DISCLAIMER =
  'Samvidhaan Says gives general legal information drawn from the sources shown. It is not legal advice and does not create a lawyer-client relationship. For your own situation, speak to a qualified lawyer or a legal services authority (NALSA helpline 15100).';

export const MAX_QUESTION = 500;
const MAX_ANSWER_CHARS = 1800;

export const SYSTEM_PROMPT = `You are Samvidhaan Says, a careful assistant that explains Indian constitutional and legal information.
RULES:
1. Use ONLY the numbered SOURCES provided. Do not use outside knowledge.
2. Do not mention any Article, Section, case name, date or number that does not appear in the SOURCES.
3. If the SOURCES do not answer the question, set "insufficient" to true and leave "answer" empty.
4. Every claim must be supported by at least one citation. Each citation has the source "id" and a "quote" copied exactly, character for character, from that source (10 to 300 characters).
5. Write plain English for a general reader, in at most 150 words. Do not give personal legal advice or predict outcomes of a person's case.
6. Reply with ONLY a JSON object: {"answer": string, "citations": [{"id": string, "quote": string}], "insufficient": boolean}`;

export function buildMessages(question: string, sources: Chunk[]) {
  const body = sources.map((c, i) => `[${i + 1}] id=${c.id} | ${c.title}\n${c.text.slice(0, 1800)}`).join('\n\n');
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: `SOURCES:\n${body}\n\nQUESTION: ${question}\n\nReply with the JSON object only.` },
  ];
}

const norm = (s: string) => s.toLowerCase().replace(/[\s ]+/g, ' ').replace(/[“”"‘’']/g, '"').replace(/[–—]/g, '-').trim();

export function extractJson(text: string): unknown | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(text.slice(start, end + 1)); } catch { return null; }
}

/** Pulls the text out of the different shapes Workers AI text models return. */
export function aiText(out: unknown): string {
  const o = out as Record<string, unknown> | null;
  if (!o) return '';
  if (typeof o.response === 'string') return o.response;
  if (o.response && typeof o.response === 'object') return JSON.stringify(o.response);
  const choices = o.choices as { message?: { content?: string } }[] | undefined;
  if (choices?.[0]?.message?.content) return choices[0].message.content;
  return '';
}

export interface Validation { ok: boolean; reason?: string; citations: Citation[] }

/** Mechanical checks. The model output is accepted only if every check passes. */
export function validate(parsed: unknown, retrieved: Chunk[]): Validation {
  const p = parsed as { answer?: unknown; citations?: unknown; insufficient?: unknown } | null;
  if (!p || typeof p.answer !== 'string') return { ok: false, reason: 'malformed', citations: [] };
  if (p.insufficient === true || !p.answer.trim()) return { ok: false, reason: 'insufficient', citations: [] };
  if (p.answer.length > MAX_ANSWER_CHARS) return { ok: false, reason: 'too-long', citations: [] };
  if (!Array.isArray(p.citations) || p.citations.length === 0) return { ok: false, reason: 'no-citations', citations: [] };
  const byId = new Map(retrieved.map((c) => [c.id, c]));
  const out: Citation[] = [];
  for (const c of p.citations as { id?: unknown; quote?: unknown }[]) {
    if (typeof c?.id !== 'string' || typeof c?.quote !== 'string') return { ok: false, reason: 'bad-citation', citations: [] };
    const chunk = byId.get(c.id);
    if (!chunk) return { ok: false, reason: 'unknown-source', citations: [] };
    if (c.quote.length < 8 || !norm(chunk.text + ' ' + chunk.title).includes(norm(c.quote))) return { ok: false, reason: 'quote-not-verbatim', citations: [] };
    out.push({ id: chunk.id, title: chunk.title, type: chunk.type, quote: c.quote, source: chunk.source, url: chunk.url });
  }
  // Every Article / case named in the answer must exist in the retrieved sources.
  const hay = norm(retrieved.map((c) => c.title + ' ' + c.text + ' ' + (c.articles ?? []).map((a) => 'article ' + a).join(' ')).join(' '));
  const art = /\barticles?\s+(\d{1,3}[A-Za-z]{0,2})(?:\s*(?:,|and|&)\s*(\d{1,3}[A-Za-z]{0,2}))*/gi;
  let m: RegExpExecArray | null;
  while ((m = art.exec(p.answer))) {
    const nums = m[0].match(/\d{1,3}[A-Za-z]{0,2}/g) ?? [];
    for (const n of nums) if (!new RegExp(`\\b${n.toLowerCase()}\\b`).test(hay)) return { ok: false, reason: 'unsupported-article', citations: [] };
  }
  const caseRe = /\b([A-Z][A-Za-z.’' ]{2,40}\sv\.?\s[A-Z][A-Za-z.’' ]{2,40})/g;
  while ((m = caseRe.exec(p.answer))) {
    const first = norm(m[1]).split(' v')[0].split(' ').filter((w) => w.length > 3).pop();
    if (first && !hay.includes(first)) return { ok: false, reason: 'unsupported-case', citations: [] };
  }
  return { ok: true, citations: out };
}

function firstSentences(t: string, n = 420): string {
  const s = t.replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '));
  return (i > 150 ? cut.slice(0, i + 1) : cut) + ' ...';
}

/** No-AI answer: shows the best source passages verbatim. Never states anything the sources do not say. */
export function extractive(hits: Scored[], notice: string): AskResponse {
  const top = hits.slice(0, 3);
  const citations: Citation[] = top.map((h) => ({ id: h.chunk.id, title: h.chunk.title, type: h.chunk.type, quote: firstSentences(h.chunk.text), source: h.chunk.source, url: h.chunk.url }));
  return {
    mode: 'sources-only',
    answer: 'These are the passages from the sources that match your question best. Read them directly; no AI summary is shown.',
    citations,
    notices: [notice, ...flagNotices(top.map((h) => h.chunk))],
    disclaimer: DISCLAIMER,
  };
}

export function flagNotices(chunks: Chunk[]): string[] {
  const n: string[] = [];
  for (const c of chunks) {
    if (c.legalFlag) n.push(`${c.title}: ${c.legalFlag.note}`);
    if (c.status && c.status !== 'in-force' && c.type === 'article') n.push(`${c.title} is marked "${c.status}" in the source text.`);
  }
  return [...new Set(n)];
}

export function refusal(reason: string): AskResponse {
  return { mode: 'refused', answer: reason, citations: [], notices: [], disclaimer: DISCLAIMER };
}

export interface AskDeps { index: Index; ai?: AiRunner | null; model: string }

export async function answerQuestion(question: string, deps: AskDeps): Promise<AskResponse> {
  const q = question.trim();
  if (!q) return refusal('Please type a question.');
  if (q.length > MAX_QUESTION) return refusal(`Please keep the question under ${MAX_QUESTION} characters.`);
  const hits = deps.index.search(q, 6);
  if (!hits.length || hits[0].score < MIN_SCORE || deps.index.coverage(q, hits.slice(0, 3)) < MIN_COVERAGE) {
    return refusal('I could not find a source in the Constitution text, amendments, curated judgments or statute list that answers this, so I will not guess. Try naming an Article, a right, or a case, or ask a lawyer or legal services authority.');
  }
  const chunks = hits.map((h) => h.chunk);
  if (!deps.ai) return extractive(hits, 'The AI service is not configured on this deployment, so only source passages are shown.');
  let verdict: Validation = { ok: false, reason: 'ai-error', citations: [] };
  let aiFailed = false;
  try {
    const out = await deps.ai.run(deps.model, { messages: buildMessages(q, chunks), max_tokens: 600, temperature: 0.1 });
    const parsed = extractJson(aiText(out));
    verdict = validate(parsed, chunks);
    if (verdict.ok) {
      return {
        mode: 'ai-grounded',
        answer: (parsed as { answer: string }).answer.trim(),
        citations: verdict.citations,
        notices: flagNotices(chunks),
        disclaimer: DISCLAIMER,
      };
    }
  } catch { aiFailed = true; }
  return extractive(hits, aiFailed ? 'The AI service did not respond, so only the source passages are shown.' : `The AI-written summary did not pass the source check (${verdict.reason}), so only the source passages are shown.`);
}

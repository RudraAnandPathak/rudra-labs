import type { Chunk } from './types';

const STOP = new Set(('a an the and or of to in on for with by is are was were be been being as at from that this these those it its i me my we our you your can could should would may might do does did what which who whom whose how why when where if then than so not no any under about into over after before between during per via shall will have has had there their they them he she his her tell explain describe say says mean meaning know give show please help want need about tell').split(' '));

export function stem(w: string): string {
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('es')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

export function tokenize(s: string): string[] {
  return (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((t) => !STOP.has(t) && t.length > 1).map(stem);
}

// Small, explicit query expansion for common lay phrasings. Terms map to words that occur in the source text.
const EXPAND: Record<string, string[]> = {
  arrest: ['arrest', 'detention', 'custody', 'magistrate'],
  police: ['police', 'arrest', 'custody'],
  privacy: ['privacy', 'liberty', 'personal'],
  speech: ['speech', 'expression', 'freedom'],
  religion: ['religion', 'conscience', 'worship'],
  education: ['education', 'school', 'children'],
  vote: ['election', 'elector', 'adult suffrage'],
  voting: ['election', 'elector', 'adult suffrage'],
  reservation: ['reservation', 'backward', 'scheduled', 'seats'],
  equality: ['equality', 'discrimination', 'equal'],
  emergency: ['emergency', 'proclamation'],
  governor: ['governor', 'state'],
  lawyer: ['legal', 'counsel', 'defended', 'aid'],
  bail: ['bail', 'liberty', 'custody'],
  fir: ['information', 'cognizable', 'police'],
  amend: ['amendment', 'article 368'],
};

export interface Scored { chunk: Chunk; score: number }

// Lay acronyms and short forms mapped to words that occur in the sources.
const ACRONYM: Record<string, string> = { rti: 'right information', fir: 'first information report', pil: 'public interest litigation', ec: 'election commission', sc: 'supreme court', hc: 'high court', cag: 'comptroller auditor general', nalsa: 'legal services' };

export class Index {
  private docs: { chunk: Chunk; tf: Map<string, number>; len: number; titleTokens: Set<string> }[] = [];
  private df = new Map<string, number>();
  private avgLen = 0;
  constructor(chunks: Chunk[]) {
    let total = 0;
    for (const chunk of chunks) {
      const toks = tokenize(chunk.text + ' ' + chunk.title);
      const tf = new Map<string, number>();
      for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
      for (const t of tf.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
      this.docs.push({ chunk, tf, len: toks.length, titleTokens: new Set(tokenize(chunk.title)) });
      total += toks.length;
    }
    this.avgLen = this.docs.length ? total / this.docs.length : 1;
  }

  /** Article numbers named in the question, e.g. "Article 21", "art. 19(1)(a)", "articles 14 and 15". */
  static articleMentions(q: string): string[] {
    const out = new Set<string>();
    const re = /\bart(?:icles?|\.)?\s*((?:\d{1,3}[A-Za-z]{0,2})(?:\s*(?:,|and|&|to|-)\s*\d{1,3}[A-Za-z]{0,2})*)/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(q))) for (const n of m[1].match(/\d{1,3}[A-Za-z]{0,2}/g) ?? []) out.add(n.toUpperCase());
    return [...out];
  }

  /** Share of the question's content words that occur in at least one of the given hits (0..1). */
  coverage(query: string, hits: Scored[]): number {
    const base = [...new Set(tokenize(query.replace(/\b([A-Za-z]{2,5})\b/g, (m) => ACRONYM[m.toLowerCase()] ?? m)))];
    if (!base.length) return 0;
    const docs = new Map(this.docs.map((d) => [d.chunk.id, d]));
    let n = 0;
    for (const t of base) if (hits.some((h) => docs.get(h.chunk.id)?.tf.has(t))) n++;
    return n / base.length;
  }

  search(query: string, k = 6): Scored[] {
    const base = tokenize(query.replace(/\b([A-Za-z]{2,5})\b/g, (m) => ACRONYM[m.toLowerCase()] ?? m));
    const terms = new Set<string>(base);
    for (const t of base) for (const e of EXPAND[t] ?? []) for (const x of tokenize(e)) terms.add(x);
    const mentions = Index.articleMentions(query);
    const N = this.docs.length;
    const k1 = 1.4, b = 0.75;
    const scored: Scored[] = [];
    for (const d of this.docs) {
      let s = 0;
      for (const t of terms) {
        const f = d.tf.get(t);
        if (!f) continue;
        const df = this.df.get(t) ?? 0;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        const w = base.includes(t) ? 1 : 0.5;
        s += w * idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / this.avgLen)));
        if (d.titleTokens.has(t)) s += 0.5 * idf;
      }
      if (d.chunk.type === 'article' && mentions.includes(d.chunk.ref.toUpperCase())) s += 12;
      if (d.chunk.type === 'judgment' && d.chunk.articles?.some((a) => mentions.includes(a.toUpperCase()))) s += 3;
      if (s > 0) scored.push({ chunk: d.chunk, score: s });
    }
    scored.sort((a, b2) => b2.score - a.score);
    return scored.slice(0, k);
  }
}

/** Minimum score below which a question is treated as unsupported by the corpus. */
export const MIN_SCORE = 4.0;
/** Minimum share of question words that the top hits must cover. */
export const MIN_COVERAGE = 0.6;

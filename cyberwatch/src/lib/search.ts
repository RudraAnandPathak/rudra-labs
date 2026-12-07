/** A small BM25 index. Everything it can return is a document that was loaded from a named source. */
export interface Doc {
  id: string;
  kind: 'cve' | 'kev' | 'advisory' | 'news' | 'term' | 'cwe' | 'lesson';
  title: string;
  text: string;
  url: string;
  source: string;
  date: string | null;
  retrieved: string | null;
  verification: string;
  confidence: string;
  /** In-app route, when the document has a page of its own. */
  route?: string;
}

const STOP = new Set('a an and are as at be but by can do does for from has have how i in is it its me my of on or our so than that the their them then there these they this to us was we were what when where which who why will with you your about into over under could should would'.split(' '));

export function tokenize(s: string): string[] {
  const out: string[] = [];
  for (const raw of s.toLowerCase().match(/cve-\d{4}-\d{4,7}|ciad-\d{4}-\d{4}|cwe-\d+|[a-z0-9][a-z0-9.+#-]*/g) ?? []) {
    if (STOP.has(raw)) continue;
    out.push(stem(raw));
  }
  return out;
}

function stem(w: string): string {
  if (/^(cve|ciad|cwe)-/.test(w) || w.length < 5) return w;
  return w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, '');
}

export class Index {
  private tf: Map<string, number>[] = [];
  private len: number[] = [];
  private df = new Map<string, number>();
  private avg = 0;
  constructor(public docs: Doc[], private k1 = 1.4, private b = 0.75) {
    for (const d of docs) {
      const toks = [...tokenize(d.title), ...tokenize(d.title), ...tokenize(d.title), ...tokenize(d.text)];
      const m = new Map<string, number>();
      for (const t of toks) m.set(t, (m.get(t) ?? 0) + 1);
      this.tf.push(m); this.len.push(toks.length);
      for (const t of m.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
    }
    this.avg = this.len.reduce((a, b2) => a + b2, 0) / Math.max(1, this.len.length);
  }
  search(query: string, k = 6, accept?: (d: Doc) => boolean): { doc: Doc; score: number }[] {
    const q = Array.from(new Set(tokenize(query)));
    if (!q.length) return [];
    const N = this.docs.length;
    const res: { doc: Doc; score: number }[] = [];
    for (let i = 0; i < N; i++) {
      const d = this.docs[i];
      if (accept && !accept(d)) continue;
      let s = 0;
      for (const t of q) {
        const f = this.tf[i].get(t);
        if (!f) continue;
        const n = this.df.get(t) ?? 0;
        const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
        s += idf * ((f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + (this.b * this.len[i]) / this.avg)));
      }
      if (s > 0) res.push({ doc: d, score: s });
    }
    return res.sort((a, b) => b.score - a.score || (b.doc.date ?? '').localeCompare(a.doc.date ?? '')).slice(0, k);
  }
}

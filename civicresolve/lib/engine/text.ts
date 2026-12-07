/** Text helpers shared by search, grievance classification and assistant retrieval. */
export function normalize(s: string): string {
  return s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}
const STOP = new Set([
  "a", "an", "the", "of", "for", "to", "in", "on", "at", "and", "or", "is", "are", "am", "i", "me", "my", "we", "you", "your", "it", "this", "that", "with", "how", "do", "does", "can", "want", "need", "get", "make", "apply", "about", "what", "which", "where", "when", "please", "help", "tell", "show", "find", "have", "has", "be", "kaise", "kya", "hai", "ka", "ki", "ke", "ko", "se", "me", "mein", "mera", "meri", "mujhe", "chahiye", "banwana", "banana", "banane", "karna", "kare", "karen",
  "का", "की", "के", "को", "से", "में", "मैं", "मेरा", "मेरी", "मुझे", "है", "हैं", "और", "या", "एक", "यह", "वह", "कैसे", "क्या", "चाहिए", "बनवाना", "बनाना", "करना", "करें", "लिए", "पर", "कि", "भी", "नहीं",
]);
export function tokens(s: string): string[] {
  return normalize(s).split(" ").filter((t) => t.length > 0 && !STOP.has(t));
}
/** Optimal string alignment distance (Damerau-Levenshtein with adjacent swaps). Operates on code points. */
export function distance(a: string, b: string): number {
  const x = [...a], y = [...b];
  if (!x.length) return y.length;
  if (!y.length) return x.length;
  const d: number[][] = Array.from({ length: x.length + 1 }, (_, i) => [i, ...Array(y.length).fill(0)]);
  for (let j = 0; j <= y.length; j++) d[0][j] = j;
  for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) {
    const c = x[i - 1] === y[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[x.length][y.length];
}
/** 1 for an exact match, less for prefix or near matches, 0 for no match. */
export function termMatch(q: string, t: string): number {
  if (q === t) return 1;
  const lq = [...q].length, lt = [...t].length;
  if (lq >= 3 && lt >= 3 && (t.startsWith(q) || q.startsWith(t))) return 0.8;
  if (lq >= 4 && lt >= 4) {
    const allow = Math.max(lq, lt) >= 8 ? 2 : 1;
    if (distance(q, t) <= allow) return 0.65;
  }
  return 0;
}
export const compact = (s: string) => normalize(s).replace(/ /g, "");

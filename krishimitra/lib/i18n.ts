export type Lang = "en" | "hi";
export interface Bi {
  en: string;
  hi: string;
}
export const b = (en: string, hi: string): Bi => ({ en, hi });
export const LANGS: { id: Lang; label: string }[] = [
  { id: "en", label: "English" },
  { id: "hi", label: "हिन्दी" },
];
/** Adding a language later: extend Lang, add a key to every Bi in lib/data, and add it to LANGS. */
export const pick = (v: Bi, lang: Lang): string => v[lang] || v.en;

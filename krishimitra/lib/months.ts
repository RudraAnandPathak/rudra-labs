import type { Lang } from "./i18n";
export const MONTHS: { en: string; hi: string }[] = [
  { en: "January", hi: "जनवरी" }, { en: "February", hi: "फ़रवरी" }, { en: "March", hi: "मार्च" }, { en: "April", hi: "अप्रैल" }, { en: "May", hi: "मई" }, { en: "June", hi: "जून" },
  { en: "July", hi: "जुलाई" }, { en: "August", hi: "अगस्त" }, { en: "September", hi: "सितंबर" }, { en: "October", hi: "अक्टूबर" }, { en: "November", hi: "नवंबर" }, { en: "December", hi: "दिसंबर" },
];
export const monthName = (m: number, lang: Lang) => MONTHS[(m - 1 + 12) % 12][lang];
export const monthRange = (r: { from: number; to: number }, lang: Lang) => (r.from === r.to ? monthName(r.from, lang) : `${monthName(r.from, lang)} – ${monthName(r.to, lang)}`);

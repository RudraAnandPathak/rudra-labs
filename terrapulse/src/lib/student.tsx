/** Student Mode state (on/off and language), remembered in this browser, plus the UI words it needs. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Lang } from "./shared/student";

const KEY = "terrapulse:student";

interface StudentState { on: boolean; lang: Lang; setOn: (v: boolean) => void; setLang: (l: Lang) => void; t: (k: keyof typeof WORDS) => string }
const Ctx = createContext<StudentState | null>(null);

function load(): { on: boolean; lang: Lang } {
  try {
    const q = new URLSearchParams(window.location.search);
    if (q.get("student") === "1") return { on: true, lang: q.get("lang") === "hi" ? "hi" : "en" };
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && typeof v.on === "boolean") return { on: v.on, lang: v.lang === "hi" ? "hi" : "en" };
  } catch { /* storage unavailable: use defaults */ }
  return { on: false, lang: "en" };
}

export function StudentProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(load);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
    document.documentElement.dataset.student = state.on ? "on" : "off";
  }, [state]);
  const setOn = useCallback((on: boolean) => setState(s => ({ ...s, on })), []);
  const setLang = useCallback((lang: Lang) => setState(s => ({ ...s, lang })), []);
  const t = useCallback((k: keyof typeof WORDS) => WORDS[k][state.lang], [state.lang]);
  const value = useMemo(() => ({ ...state, setOn, setLang, t }), [state, setOn, setLang, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStudent(): StudentState {
  const c = useContext(Ctx);
  if (!c) throw new Error("useStudent must be used inside StudentProvider");
  return c;
}

export const WORDS = {
  studentMode: { en: "Student mode", hi: "स्टूडेंट मोड" },
  explained: { en: "Explained simply", hi: "आसान भाषा में" },
  what: { en: "What it shows", hi: "यह क्या दिखाता है" },
  meaning: { en: "What it means", hi: "इसका मतलब" },
  compare: { en: "Think of it like this", hi: "ऐसे समझिए" },
  quiz: { en: "Quick quiz", hi: "छोटा क्विज़" },
  startQuiz: { en: "Test yourself: 3 questions", hi: "खुद को परखें: 3 सवाल" },
  check: { en: "Check answer", hi: "जवाब जाँचें" },
  next: { en: "Next question", hi: "अगला सवाल" },
  finish: { en: "See my score", hi: "मेरा स्कोर देखें" },
  correct: { en: "Correct!", hi: "सही!" },
  wrong: { en: "Not quite.", hi: "सही नहीं।" },
  again: { en: "Try again", hi: "फिर से करें" },
  close: { en: "Close quiz", hi: "क्विज़ बंद करें" },
  scoreOf: { en: "out of 3", hi: "में से 3" },
  aiNote: { en: "Written by AI using only the data shown here. Every number is checked against the data before it is shown.", hi: "यह व्याख्या AI ने सिर्फ़ यहाँ दिखाए गए डेटा से लिखी है। दिखाने से पहले हर संख्या को डेटा से जाँचा जाता है।" },
  autoNote: { en: "Written automatically from the data shown here.", hi: "यह व्याख्या यहाँ दिखाए गए डेटा से अपने-आप लिखी गई है।" },
  loading: { en: "Writing a simple explanation", hi: "आसान व्याख्या लिखी जा रही है" },
  tapWords: { en: "Tap the dotted words to see what they mean.", hi: "बिंदीदार शब्दों पर टैप करके उनका मतलब देखें।" },
  inSimpleWords: { en: "In simple words", hi: "आसान शब्दों में" },
  glossary: { en: "Glossary", hi: "शब्दकोश" },
  question: { en: "Question", hi: "सवाल" },
};

/** Small-caps label style: letter-spaced mono for English, plain for Hindi (spacing breaks Devanagari letters apart). */
export function capsClass(lang: Lang): string {
  return lang === "hi" ? "text-xs font-medium" : "font-mono text-[11px] uppercase tracking-[0.16em]";
}

import { useState } from "react";
import { useAsync } from "../../lib/data";
import { explain, type ExplainRequest } from "../../lib/explainClient";
import type { Explanation, QuizQuestion } from "../../lib/shared/student";
import { capsClass, useStudent } from "../../lib/student";
import { Loading } from "../ui";
import { GlossaryText } from "./GlossaryText";
import Quiz from "./Quiz";

interface Props { request: ExplainRequest; fallback: () => Explanation | null; quiz?: QuizQuestion[] | null }

/** "Explained simply" box shown under a chart (or a space card) when Student Mode is on. */
export default function StudentPanel({ request, fallback, quiz }: Props) {
  const { t, lang } = useStudent();
  const [quizOpen, setQuizOpen] = useState(false);
  const reqKey = JSON.stringify(request);
  const st = useAsync(() => explain(request, lang, fallback), [reqKey, lang]);
  const used = new Set<string>(); // fresh each render: mark each glossary word once per panel

  return (
    <section aria-label={t("explained")} lang={lang} className="@container mt-4 rounded-xl border border-lime/25 bg-gradient-to-br from-forest/50 to-charcoal/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={`flex items-center gap-2 text-lime ${capsClass(lang)}`}><CapIcon /> {t("explained")}</p>
        <p className="text-[11px] text-mute">{t("tapWords")}</p>
      </div>
      {st.status === "loading" && <Loading label={t("loading")} />}
      {st.status === "error" && <p className="mt-3 text-sm text-mute">{st.error}</p>}
      {st.status === "ready" && (
        <>
          <dl className="mt-3 grid gap-3 @2xl:grid-cols-3">
            {(["what", "meaning", "compare"] as const).map(k => (
              <div key={k} className="rounded-lg bg-void/30 p-3">
                <dt className={`text-[11px] font-medium text-cyan ${lang === "hi" ? "" : "uppercase tracking-wider"}`}>{t(k)}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-ink"><GlossaryText text={st.data.explanation[k]} used={used} /></dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-[11px] text-mute">{st.data.source === "ai" ? t("aiNote") : t("autoNote")}</p>
        </>
      )}
      {quiz && quiz.length > 0 && (
        <div className="mt-3">
          {quizOpen ? <Quiz key={lang} questions={quiz} onClose={() => setQuizOpen(false)} />
            : <button className="btn" onClick={() => setQuizOpen(true)}>✎ {t("startQuiz")}</button>}
        </div>
      )}
    </section>
  );
}

export function CapIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 9l10-5 10 5-10 5L2 9z" /><path d="M6 11v5c2 2 10 2 12 0v-5" /><path d="M22 9v6" />
    </svg>
  );
}

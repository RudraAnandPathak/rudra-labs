import { useState } from "react";
import type { QuizQuestion } from "../../lib/shared/student";
import { useStudent } from "../../lib/student";

/** Three-question quiz with instant feedback. Answers are checked against the chart's own numbers. */
export default function Quiz({ questions, onClose }: { questions: QuizQuestion[]; onClose: () => void }) {
  const { t, lang } = useStudent();
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const q = questions[i];

  const check = () => { if (picked === null) return; setChecked(true); if (picked === q.answer) setScore(s => s + 1); };
  const next = () => {
    if (i + 1 >= questions.length) { setDone(true); return; }
    setI(i + 1); setPicked(null); setChecked(false);
  };
  const restart = () => { setI(0); setPicked(null); setChecked(false); setScore(0); setDone(false); };

  if (done) {
    const msg = score === 3 ? (lang === "hi" ? "शानदार! आपने यह चार्ट अच्छी तरह समझ लिया।" : "Brilliant! You read this chart like a scientist.")
      : score === 2 ? (lang === "hi" ? "बहुत अच्छा! एक बार फिर चार्ट देखें।" : "Nicely done! Have one more look at the chart.")
      : (lang === "hi" ? "कोई बात नहीं। ऊपर की व्याख्या पढ़कर फिर कोशिश करें।" : "No problem. Read the explanation above and try again.");
    return (
      <div className="rounded-xl border border-lime/30 bg-forest/40 p-4" role="status">
        <p className="font-display text-3xl text-lime">{lang === "hi" ? `3 में से ${score}` : `${score} out of 3`}</p>
        <p className="mt-1 text-sm text-ink-2">{msg}</p>
        <div className="mt-3 flex gap-2"><button className="btn" onClick={restart}>{t("again")}</button><button className="btn" onClick={onClose}>{t("close")}</button></div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-charcoal/70 p-4">
      <p className={`text-mute ${lang === "hi" ? "text-xs" : "font-mono text-[10px] uppercase tracking-wider"}`}>{t("question")} {i + 1} / {questions.length}</p>
      <fieldset className="mt-2">
        <legend className="text-sm font-medium text-ink">{q.question}</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {q.options.map((o, k) => {
            const state = !checked ? (picked === k ? "border-lime/70 bg-lime/10 text-ink" : "border-line text-ink-2 hover:border-lime/40")
              : k === q.answer ? "border-lime bg-lime/15 text-ink" : picked === k ? "border-alert/60 bg-alert/10 text-ink-2" : "border-line text-mute";
            return (
              <label key={k} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ${state}`}>
                <input type="radio" name={`q-${q.id}`} className="accent-[#b5df63]" checked={picked === k} disabled={checked} onChange={() => setPicked(k)} />
                {o}
              </label>
            );
          })}
        </div>
      </fieldset>
      {checked && (
        <p className={`mt-3 text-sm ${picked === q.answer ? "text-lime" : "text-alert"}`} role="status">
          <strong>{picked === q.answer ? t("correct") : t("wrong")}</strong> <span className="text-ink-2">{q.why}</span>
        </p>
      )}
      <div className="mt-3 flex gap-2">
        {!checked ? <button className="btn-primary" disabled={picked === null} onClick={check}>{t("check")}</button>
          : <button className="btn-primary" onClick={next}>{i + 1 >= questions.length ? t("finish") : t("next")}</button>}
        <button className="btn" onClick={onClose}>{t("close")}</button>
      </div>
    </div>
  );
}

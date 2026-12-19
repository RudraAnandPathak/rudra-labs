import { useStudent } from "../../lib/student";
import { CapIcon } from "./StudentPanel";

/** Header switch for Student Mode, with an English / Hindi choice while it is on. */
export default function StudentToggle({ compact = false }: { compact?: boolean }) {
  const { on, setOn, lang, setLang, t } = useStudent();
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" role="switch" aria-checked={on} onClick={() => setOn(!on)} title={t("studentMode")}
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] transition ${on ? "border-lime/60 bg-lime/15 text-lime" : "border-line text-ink-2 hover:border-lime/40 hover:text-ink"}`}>
        <CapIcon />
        {!compact && <span className="hidden sm:inline">{t("studentMode")}</span>}
        <span className={`relative h-4 w-7 rounded-full transition ${on ? "bg-lime" : "bg-line"}`} aria-hidden>
          <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-void transition ${on ? "left-3.5" : "left-0.5"}`} />
        </span>
      </button>
      {on && (
        <div role="radiogroup" aria-label="Language / भाषा" className="inline-flex rounded-full border border-line bg-charcoal p-0.5">
          {(["en", "hi"] as const).map(l => (
            <button key={l} role="radio" aria-checked={lang === l} onClick={() => setLang(l)}
              className={`rounded-full px-2.5 py-1 text-xs transition ${lang === l ? "bg-lime text-void" : "text-ink-2 hover:text-ink"}`}>{l === "en" ? "EN" : "हिंदी"}</button>
          ))}
        </div>
      )}
    </div>
  );
}

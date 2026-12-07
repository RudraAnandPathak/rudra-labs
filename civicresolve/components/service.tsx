"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExternalLink, Bookmark, BookmarkCheck, Columns3 } from "lucide-react";
import { Badge, Button, Select, cx } from "./ui";
import { useI18n, useStore } from "../lib/client/store";
import { CATEGORIES, DEPT_BY_ID, SERVICES, SERVICE_BY_ID, sourcesFor } from "../lib/data";
import type { Service, Verification } from "../lib/data/types";
import type { Bi } from "../lib/i18n";

export function VerifBadge({ v }: { v: Verification }) {
  const { tr } = useI18n();
  return v === "verified" ? <Badge tone="good">{tr("Verified from official pages", "आधिकारिक पृष्ठों से सत्यापित")}</Badge>
    : v === "partially_verified" ? <Badge tone="watch">{tr("Partly verified", "आंशिक रूप से सत्यापित")}</Badge>
    : <Badge tone="bad">{tr("Not verified yet", "अभी सत्यापित नहीं")}</Badge>;
}

export function Sources({ ids }: { ids: string[] }) {
  const { tr, lang } = useI18n();
  const list = sourcesFor(ids);
  if (!list.length) return null;
  return (
    <details className="mt-3 rounded-lg border border-line bg-mist px-4 py-3 text-sm">
      <summary className="cursor-pointer font-bold text-navy">{tr(`Official sources (${list.length})`, `आधिकारिक स्रोत (${list.length})`)}</summary>
      <ul className="mt-3 space-y-2.5">
        {list.map((s) => (
          <li key={s.id}>
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1.5 font-semibold text-royal-deep underline underline-offset-2">{s.title}<ExternalLink className="mt-1 size-3.5 shrink-0" aria-hidden /><span className="sr-only">{tr("opens in a new tab", "नए टैब में खुलता है")}</span></a>
            <p className="text-xs text-muted">{s.publisher} · {tr("read on", "पढ़ा गया")} <span className="num">{s.retrieved}</span>{s.note ? ` · ${s.note}` : ""}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted">{lang === "hi" ? "सरकारी पृष्ठ बदल सकते हैं। आवेदन से पहले आधिकारिक पोर्टल पर पुष्टि करें।" : "Government pages change. Confirm on the official portal before you apply."}</p>
    </details>
  );
}

export function ServicePicker({ value, onChange, label, withVerifiedOnly }: { value: string; onChange: (id: string) => void; label?: string; withVerifiedOnly?: boolean }) {
  const { t, tr } = useI18n();
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label ?? tr("Service", "सेवा")}</span>
      <Select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{tr("Choose a service", "सेवा चुनें")}</option>
        {CATEGORIES.map((c) => {
          const list = SERVICES.filter((s) => s.category === c.id && (!withVerifiedOnly || s.verification !== "needs_verification"));
          return list.length ? <optgroup key={c.id} label={t(c.name)}>{list.map((s) => <option key={s.id} value={s.id}>{t(s.name)}</option>)}</optgroup> : null;
        })}
      </Select>
    </label>
  );
}

/** Reads ?service= and keeps it in sync with the picker. Pages using this must sit inside <Suspense>. */
export function useServiceParam(): Service | null {
  const sp = useSearchParams();
  const id = sp.get("service");
  return id ? SERVICE_BY_ID[id] ?? null : null;
}

export function ServiceCard({ s, matched }: { s: Service; matched?: string[] }) {
  const { t, tr } = useI18n();
  const { state, dispatch } = useStore();
  const saved = state.saved.includes(s.id), cmp = state.compare.includes(s.id);
  const dept = DEPT_BY_ID[s.departmentId];
  return (
    <article className="flex h-full flex-col rounded-xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-center gap-2"><VerifBadge v={s.verification} />{s.state === "IN" && <Badge tone="info">{tr("Central", "केंद्रीय")}</Badge>}</div>
      <h3 className="mt-3 text-lg font-extrabold text-navy"><Link href={`/app/services/${s.id}/`} className="hover:underline">{t(s.name)}</Link></h3>
      <p className="mt-1 text-sm text-muted">{dept ? t(dept.name) : ""}</p>
      <p className="mt-2 flex-1 text-[15px] leading-relaxed">{t(s.summary)}</p>
      {matched && matched.length > 0 && <p className="mt-2 text-xs text-muted">{tr("Matched:", "मिलान:")} {matched.slice(0, 4).join(", ")}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/app/services/${s.id}/`} className="inline-flex min-h-11 items-center rounded-lg bg-royal px-4 text-sm font-bold text-white hover:bg-royal-deep">{tr("View details", "विवरण देखें")}</Link>
        <Button variant="secondary" aria-pressed={saved} onClick={() => dispatch({ type: "toggleSaved", id: s.id })}>{saved ? <BookmarkCheck className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}{saved ? tr("Saved", "सहेजा गया") : tr("Save", "सहेजें")}</Button>
        <Button variant="ghost" aria-pressed={cmp} onClick={() => dispatch({ type: "toggleCompare", id: s.id })}><Columns3 className="size-4" aria-hidden />{cmp ? tr("In compare", "तुलना में") : tr("Compare", "तुलना")}</Button>
      </div>
    </article>
  );
}

export function T({ v }: { v: Bi }) { const { t } = useI18n(); return <>{t(v)}</>; }
export const LinkOut = ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={cx("inline-flex items-center gap-1.5 font-semibold text-royal-deep underline underline-offset-2", className)}>{children}<ExternalLink className="size-3.5" aria-hidden /></a>
);

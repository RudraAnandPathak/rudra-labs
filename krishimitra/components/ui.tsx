"use client";
import Link from "next/link";
import { useId, type ButtonHTMLAttributes, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, SearchX, Loader2 } from "lucide-react";
import { useI18n } from "../lib/client/store";
import type { Bi } from "../lib/i18n";

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

export function PageHeader({ title, intro, actions }: { title: string; intro?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-extrabold text-forest sm:text-[2rem]">{title}</h1>
        {intro && <p className="mt-2 text-[15px] leading-relaxed text-muted">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
const btn = "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 min-h-11";
const variants = {
  primary: "bg-green text-white hover:bg-green-deep",
  secondary: "border border-line bg-surface text-forest hover:bg-leaf-wash",
  ghost: "text-green-deep hover:bg-leaf-wash",
  danger: "border border-bad/40 bg-surface text-bad hover:bg-bad-wash",
  light: "bg-cream text-forest hover:bg-white",
  outlineLight: "border border-white/40 text-white hover:bg-white/10",
};
export function Button({ variant = "primary", className, busy, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; busy?: boolean }) {
  return (
    <button type="button" {...p} disabled={p.disabled || busy} className={cx(btn, variants[variant], className)}>
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
export function LinkButton({ href, variant = "primary", children, className }: { href: string; variant?: keyof typeof variants; children: ReactNode; className?: string }) {
  return <Link href={href} className={cx(btn, variants[variant], className)}>{children}</Link>;
}
const field = "w-full rounded-lg border border-[#b9bdb0] bg-surface px-3 py-2.5 text-[15px] text-ink placeholder:text-muted/70 min-h-11";
export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && <span role="alert" className="mt-1 block text-xs font-semibold text-bad">{error}</span>}
    </label>
  );
}
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(field, p.className)} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(field, p.className)} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(field, "min-h-28", p.className)} />;
export function Check({ label, ...p }: { label: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input id={id} type="checkbox" {...p} className="mt-1 size-5 shrink-0 accent-[#27864a]" />
      <label htmlFor={id} className="text-sm leading-relaxed text-ink">{label}</label>
    </div>
  );
}
export function Section({ title, aside, children, id }: { title?: string; aside?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="mb-10 border-t border-line pt-6 first:border-t-0 first:pt-0">
      {(title || aside) && (
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          {title && <h2 className="text-xl font-bold text-forest">{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}
export const Panel = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cx("rounded-xl border border-line bg-surface p-5", className)}>{children}</div>;

export type Tone = "good" | "watch" | "bad" | "info";
const TONE: Record<Tone, string> = { good: "bg-ok-wash text-ok", watch: "bg-warn-wash text-warn", bad: "bg-bad-wash text-bad", info: "bg-info-wash text-info" };
const TONE_ICON = { good: CheckCircle2, watch: AlertTriangle, bad: ShieldAlert, info: Info };
export function Badge({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  const Icon = TONE_ICON[tone];
  return <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", TONE[tone])}><Icon className="size-3.5" aria-hidden />{children}</span>;
}
export function Notice({ tone = "info", title, children }: { tone?: "info" | "warn" | "bad" | "ok"; title?: string; children: ReactNode }) {
  const t = { info: "bg-info-wash border-info/25", warn: "bg-warn-wash border-warn/30", bad: "bg-bad-wash border-bad/30", ok: "bg-ok-wash border-ok/30" }[tone];
  const Icon = { info: Info, warn: AlertTriangle, bad: ShieldAlert, ok: CheckCircle2 }[tone];
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cx("flex gap-3 rounded-lg border p-4 text-sm leading-relaxed text-ink", t)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>{title && <p className="font-bold">{title}</p>}<div>{children}</div></div>
    </div>
  );
}
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-[#b9bdb0] bg-surface/60 px-6 py-12 text-center">
      <SearchX className="mx-auto size-7 text-muted" aria-hidden />
      <h2 className="mt-3 text-lg font-bold text-forest">{title}</h2>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: Tone }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-xs font-semibold text-muted">{label}</p>
      <p className={cx("num mt-1 font-display text-2xl font-extrabold", tone === "bad" ? "text-bad" : tone === "watch" ? "text-warn" : "text-forest")}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
    </div>
  );
}
export function Table({ head, rows, caption }: { head: ReactNode[]; rows: ReactNode[][]; caption?: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="w-full min-w-[32rem] text-left text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-leaf-wash text-forest"><tr>{head.map((h, i) => <th key={i} scope="col" className="px-3 py-2.5 font-bold">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-hair">{r.map((c, j) => <td key={j} className="num px-3 py-2.5 align-top">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
export function Bilingual({ v }: { v: Bi }) { const { t } = useI18n(); return <>{t(v)}</>; }
export function Spinner({ label }: { label: string }) { return <p role="status" className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" aria-hidden />{label}</p>; }
export function SourceLine({ children }: { children: ReactNode }) { return <p className="mt-2 text-xs text-muted">{children}</p>; }

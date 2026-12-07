"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { AlertTriangle, CheckCircle2, CircleHelp, Info, ShieldAlert, SearchX, Loader2 } from "lucide-react";
import type { FindingStatus } from "../lib/schema";
import { postJson, ApiError } from "../lib/client/api";

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

export function PageHeader({ title, intro, actions }: { title: string; intro?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-semibold leading-tight text-ink">{title}</h1>
        {intro && <p className="mt-2 text-[15px] leading-relaxed text-muted">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

const btn = "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 min-h-11";
const variants = {
  primary: "bg-brand text-white hover:bg-brand-deep",
  secondary: "border border-line bg-surface text-ink hover:bg-brand-wash",
  ghost: "text-brand hover:bg-brand-wash",
  danger: "border border-bad/40 bg-surface text-bad hover:bg-bad-wash",
};
export function Button({ variant = "primary", className, busy, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; busy?: boolean }) {
  return (
    <button {...p} disabled={p.disabled || busy} className={cx(btn, variants[variant], className)}>
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
export function LinkButton({ href, variant = "primary", children, className }: { href: string; variant?: keyof typeof variants; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cx(btn, variants[variant], className)}>
      {children}
    </Link>
  );
}

const field = "w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[15px] text-ink placeholder:text-muted/70 min-h-11";
export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && (
        <span role="alert" className="mt-1 block text-xs font-medium text-bad">
          {error}
        </span>
      )}
    </label>
  );
}
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(field, p.className)} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(field, p.className)} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(field, "min-h-28", p.className)} />;

/** A page region: a heading and content, separated by space and a hairline rather than boxed. */
export function Section({ title, aside, children, id }: { title?: string; aside?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="mb-10 border-t border-line pt-6 first:border-t-0 first:pt-0">
      {(title || aside) && (
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          {title && <h2 className="text-xl font-semibold text-ink">{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}
export const Panel = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cx("rounded-xl border border-line bg-surface p-5", className)}>{children}</div>;

const STATUS: Record<FindingStatus, { label: string; cls: string; Icon: typeof Info }> = {
  verified_discrepancy: { label: "Verified mathematical discrepancy", cls: "bg-bad-wash text-bad", Icon: ShieldAlert },
  potential_anomaly: { label: "Potential anomaly", cls: "bg-warn-wash text-warn", Icon: AlertTriangle },
  missing_information: { label: "Missing information", cls: "bg-info-wash text-info", Icon: CircleHelp },
  unverified_tariff_discrepancy: { label: "Unverified tariff discrepancy", cls: "bg-warn-wash text-warn", Icon: AlertTriangle },
  no_discrepancy: { label: "No discrepancy found", cls: "bg-ok-wash text-ok", Icon: CheckCircle2 },
};
export const statusLabel = (s: FindingStatus) => STATUS[s].label;
export function StatusBadge({ status }: { status: FindingStatus }) {
  const { label, cls, Icon } = STATUS[status];
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", cls)}>
      <Icon className="size-3.5" aria-hidden />
      {label}
    </span>
  );
}

export function Notice({ tone = "info", title, children }: { tone?: "info" | "warn" | "bad" | "ok"; title?: string; children: ReactNode }) {
  const t = { info: "bg-info-wash text-ink border-info/25", warn: "bg-warn-wash text-ink border-warn/30", bad: "bg-bad-wash text-ink border-bad/30", ok: "bg-ok-wash text-ink border-ok/30" }[tone];
  const Icon = { info: Info, warn: AlertTriangle, bad: ShieldAlert, ok: CheckCircle2 }[tone];
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cx("flex gap-3 rounded-lg border p-4 text-sm leading-relaxed", t)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-surface/60 px-6 py-12 text-center">
      <SearchX className="mx-auto size-7 text-muted" aria-hidden />
      <h2 className="mt-3 text-lg font-semibold">{title}</h2>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Table({ head, rows, align, label }: { head: string[]; rows: ReactNode[][]; align?: ("l" | "r")[]; label?: string }) {
  return (
    <div tabIndex={0} role="region" aria-label={label ?? "Data table"} className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="w-full min-w-[32rem] text-left text-sm">
        <thead>
          <tr className="border-b border-line bg-paper/60">
            {head.map((h, i) => (
              <th key={h} scope="col" className={cx("px-4 py-2.5 font-semibold text-ink", align?.[i] === "r" && "text-right")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-hair last:border-0">
              {r.map((c, j) => (
                <td key={j} className={cx("px-4 py-2.5 align-top", align?.[j] === "r" && "num text-right")}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div>
      <p className="text-sm text-muted">{label}</p>
      <p className="num mt-0.5 font-display text-2xl font-semibold text-ink">{value}</p>
      {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
    </div>
  );
}

/** Runs a POST whenever the body changes (debounced) and tracks loading and errors. */
export function useServerResult<T>(path: string, body: unknown | null, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);
  useEffect(() => {
    if (body === null) {
      setData(null);
      return;
    }
    const id = ++seq.current;
    setLoading(true);
    const t = setTimeout(() => {
      postJson<T>(path, body)
        .then((d) => id === seq.current && (setData(d), setError(null)))
        .catch((e) => id === seq.current && (setError(e instanceof ApiError ? e : new ApiError("unknown", "Something went wrong.", 0)), setData(null)))
        .finally(() => id === seq.current && setLoading(false));
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { data, error, loading };
}

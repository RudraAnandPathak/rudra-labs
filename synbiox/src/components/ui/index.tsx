"use client";
import { forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import type { ApiClientError } from "@/lib/api";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type BtnVariant = "primary" | "ghost" | "subtle" | "ai" | "danger";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-cyan text-navy hover:bg-[#5fe6ff] font-medium",
  ghost: "border border-line text-soft hover:border-cyan/60 hover:text-white",
  subtle: "text-muted hover:text-soft hover:bg-white/5",
  ai: "bg-violet text-white hover:bg-[#9a78ff] font-medium",
  danger: "border border-danger/40 text-danger hover:bg-danger/10",
};

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" }>(
  function Button({ variant = "ghost", size = "md", className, ...rest }, ref) {
    return (
      <button
        ref={ref}
        className={cx(
          "inline-flex items-center justify-center gap-2 rounded-lg transition-colors disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap",
          size === "sm" ? "h-8 px-3 text-[13px]" : "h-10 px-4 text-sm",
          BTN[variant],
          className,
        )}
        {...rest}
      />
    );
  },
);

export function LinkButton({ href, children, variant = "ghost", className, external }: { href: string; children: ReactNode; variant?: BtnVariant; className?: string; external?: boolean }) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={cx("inline-flex items-center justify-center gap-2 rounded-lg h-10 px-4 text-sm transition-colors", BTN[variant], className)}
    >
      {children}
    </a>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string }>(function Input(
  { label, hint, className, id, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <label htmlFor={fid} className="flex flex-col gap-1.5 min-w-0">
      {label && <span className="text-[13px] text-muted">{label}</span>}
      <input
        ref={ref}
        id={fid}
        className={cx(
          "h-10 rounded-lg bg-navy/70 border border-line px-3 text-sm text-soft placeholder:text-muted/70 focus:border-cyan/70 outline-none transition-colors",
          className,
        )}
        {...rest}
      />
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
});

export function Select({ label, children, className, id, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <label htmlFor={fid} className="flex flex-col gap-1.5 min-w-0">
      {label && <span className="text-[13px] text-muted">{label}</span>}
      <select id={fid} className={cx("h-10 rounded-lg bg-navy/70 border border-line px-2.5 text-sm text-soft focus:border-cyan/70 outline-none", className)} {...rest}>
        {children}
      </select>
    </label>
  );
}

export function Panel({ children, className, as: As = "section", ...rest }: { children: ReactNode; className?: string; as?: "section" | "div" | "article" | "aside" } & Record<string, unknown>) {
  return (
    <As className={cx("glass rounded-2xl p-5", className)} {...rest}>
      {children}
    </As>
  );
}

export function PanelTitle({ children, aside, id }: { children: ReactNode; aside?: ReactNode; id?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 mb-4">
      <h2 id={id} className="text-[17px] font-medium tracking-tight text-white">
        {children}
      </h2>
      {aside}
    </div>
  );
}

export function Chip({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "cyan" | "violet" | "ok" | "warn" | "danger"; className?: string }) {
  const t = {
    neutral: "bg-white/5 text-soft/85 border-line",
    cyan: "bg-cyan/10 text-cyan border-cyan/25",
    violet: "bg-violet/12 text-[#b9a3ff] border-violet/30",
    ok: "bg-ok/10 text-ok border-ok/25",
    warn: "bg-warn/10 text-warn border-warn/25",
    danger: "bg-danger/10 text-danger border-danger/25",
  }[tone];
  return <span className={cx("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs", t, className)}>{children}</span>;
}

export function Ident({ children, href }: { children: ReactNode; href?: string }) {
  const cls = "font-mono text-[12px] text-cyan/90";
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cx(cls, "hover:underline underline-offset-2")}>
      {children}
    </a>
  ) : (
    <span className={cls}>{children}</span>
  );
}

export function Skeleton({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cx("space-y-3", className)} aria-hidden>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton h-4" style={{ width: `${92 - ((i * 17) % 40)}%` }} />
      ))}
    </div>
  );
}

export function LoadingBlock({ label = "Retrieving data", lines = 4 }: { label?: string; lines?: number }) {
  return (
    <div role="status" aria-live="polite" className="py-2">
      <div className="flex items-center gap-2 text-sm text-muted mb-4">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full rounded-full bg-cyan opacity-60 animate-ping" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan" />
        </span>
        {label}
      </div>
      <Skeleton lines={lines} />
    </div>
  );
}

export function ErrorState({ error, onRetry, compact }: { error: ApiClientError | Error | string; onRetry?: () => void; compact?: boolean }) {
  const msg = typeof error === "string" ? error : error.message;
  const code = typeof error === "object" && "code" in error ? (error as ApiClientError).code : "";
  const notConfigured = code === "ai_not_configured";
  return (
    <div role="alert" className={cx("rounded-xl border px-4 py-3 text-sm", notConfigured ? "border-violet/40 bg-violet/8" : "border-danger/35 bg-danger/8", compact && "py-2")}>
      <p className={notConfigured ? "text-[#c7b6ff]" : "text-[#ffb3bf]"}>{msg}</p>
      {notConfigured && <p className="text-muted mt-1">The site owner can enable AI by setting the GEMINI_API_KEY secret (see README).</p>}
      {onRetry && !notConfigured && (
        <button onClick={onRetry} className="mt-2 text-cyan hover:underline text-[13px]">
          Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line px-5 py-8 text-center">
      <p className="text-soft">{title}</p>
      {children && <div className="text-sm text-muted mt-1.5">{children}</div>}
    </div>
  );
}

export function formatDateTime(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function SourceNote({ sources, retrievedAt, children }: { sources: { name: string; url: string }[]; retrievedAt?: string | null; children?: ReactNode }) {
  return (
    <p className="text-xs text-muted leading-relaxed">
      Data from{" "}
      {sources.map((s, i) => (
        <span key={s.url + i}>
          {i > 0 && (i === sources.length - 1 ? " and " : ", ")}
          <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-soft/80 underline decoration-line underline-offset-2 hover:text-cyan">
            {s.name}
          </a>
        </span>
      ))}
      {retrievedAt ? `, retrieved ${formatDateTime(retrievedAt)}` : ""}.{children ? <> {children}</> : null}
    </p>
  );
}

export function AiLabel({ model }: { model?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[#b9a3ff]">
      <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z" fill="currentColor" />
      </svg>
      AI-generated{model ? ` with ${model}` : ""}
    </span>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-7">
      <div className="max-w-3xl">
        <h1 className="font-serif text-[2.1rem] md:text-[2.6rem] leading-[1.08] tracking-[-0.01em] text-white">{title}</h1>
        {description && <div className="text-muted mt-2.5 text-[15px] max-w-[68ch]">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 border-b border-line overflow-x-auto scrollbar-thin">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cx(
            "px-3.5 py-2.5 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors",
            value === t.value ? "border-cyan text-white" : "border-transparent text-muted hover:text-soft",
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1.5 text-xs text-muted">{t.count.toLocaleString("en")}</span>}
        </button>
      ))}
    </div>
  );
}

export function ModeToggle({ mode, onChange }: { mode: "beginner" | "research"; onChange: (m: "beginner" | "research") => void }) {
  return (
    <div role="radiogroup" aria-label="Explanation mode" className="inline-flex rounded-lg border border-line p-0.5 bg-navy/60">
      {(["beginner", "research"] as const).map((m) => (
        <button
          key={m}
          role="radio"
          aria-checked={mode === m}
          onClick={() => onChange(m)}
          className={cx("px-3 h-8 rounded-md text-[13px] transition-colors", mode === m ? "bg-violet text-white" : "text-muted hover:text-soft")}
        >
          {m === "beginner" ? "Beginner mode" : "Research mode"}
        </button>
      ))}
    </div>
  );
}

export function Disclaimer({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted border-l-2 border-warn/60 pl-3 py-0.5">{children}</p>;
}

export function Stat({ value, label, sub }: { value: ReactNode; label: string; sub?: ReactNode }) {
  return (
    <div>
      <div className="text-2xl font-medium text-white tabular-nums">{value}</div>
      <div className="text-[13px] text-muted mt-0.5">{label}</div>
      {sub && <div className="text-xs text-muted/80 mt-1">{sub}</div>}
    </div>
  );
}

export function ScoreBar({ value, tone = "cyan" }: { value: number; tone?: "cyan" | "violet" }) {
  return (
    <div className="h-1.5 w-full rounded-full bg-white/8 overflow-hidden" aria-hidden>
      <div className={cx("h-full rounded-full", tone === "cyan" ? "bg-cyan" : "bg-violet")} style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }} />
    </div>
  );
}

export function prettyStatus(s: string) {
  return s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}

"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { FileSearch } from "lucide-react";
import type { Evidence } from "@/lib/core/types";
import { Drawer } from "./ui";

const Ctx = createContext<(e: Evidence[], title?: string) => void>(() => undefined);

/** One provider per page: any evidence tab on the page opens the same drawer with the verbatim passage. */
export function EvidenceProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<{ ev: Evidence[]; title: string } | null>(null);
  return (
    <Ctx.Provider value={(ev, title = "Where this comes from") => ev.length && setOpen({ ev, title })}>
      {children}
      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ""}>
        <p className="hint mb-4">These words are copied from your document. If a value looks wrong, read it here against the original before relying on it.</p>
        <div className="grid gap-4">
          {open?.ev.map((e, i) => (
            <div key={i} className="grid gap-2">
              <div className="flex items-center gap-2 text-sm"><span className="evi" style={{ cursor: "default" }}>p.{e.page}</span>{e.section && <span className="mute">{e.section}</span>}</div>
              <blockquote className="quote m-0">{e.quote}</blockquote>
            </div>
          ))}
        </div>
      </Drawer>
    </Ctx.Provider>
  );
}

export function EvidenceTab({ evidence, title, max = 2 }: { evidence: Evidence[]; title?: string; max?: number }) {
  const show = useContext(Ctx);
  if (!evidence.length) return null;
  const pages = [...new Set(evidence.map((e) => e.page))];
  const label = pages.slice(0, max).map((p) => `p.${p}`).join(" ") + (pages.length > max ? ` +${pages.length - max}` : "");
  return <button type="button" className="evi" onClick={() => show(evidence, title)} aria-label={`Show source: ${label.replace(/p\./g, "page ")}`}><FileSearch size={11} aria-hidden />{label}</button>;
}

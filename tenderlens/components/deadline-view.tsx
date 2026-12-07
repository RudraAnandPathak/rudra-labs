"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, CalendarX2 } from "lucide-react";
import { monthGrid, type DeadlineItem } from "@/lib/core/deadlines";
import { formatDate } from "@/lib/core/dates";
import { EvidenceTab } from "./evidence";
import { Empty } from "./ui";

const TONE = { passed: "b-bad", today: "b-bad", urgent: "b-bad", soon: "b-warn", upcoming: "b-ok" } as const;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Calendar plus list of dates exactly as the tenders state them. If a tender gives no date, nothing is drawn for it. */
export function DeadlineView({ items, linkDocs }: { items: DeadlineItem[]; linkDocs?: boolean }) {
  const first = items.find((i) => i.state !== "passed") ?? items[0];
  const start = first ? new Date(first.iso.slice(0, 10) + "T00:00:00Z") : new Date();
  const [ym, setYm] = useState({ y: start.getUTCFullYear(), m: start.getUTCMonth() });
  const cells = useMemo(() => monthGrid(ym.y, ym.m, items), [ym, items]);
  const [sel, setSel] = useState<string | null>(null);
  const shown = sel ? items.filter((i) => i.iso.startsWith(sel)) : items;
  const step = (d: number) => setYm(({ y, m }) => { const n = new Date(Date.UTC(y, m + d, 1)); return { y: n.getUTCFullYear(), m: n.getUTCMonth() }; });

  if (!items.length) return <div className="card"><Empty icon={<CalendarX2 size={38} />} title="No dates stated">None of the analysed tenders states a deadline or meeting date TenderLens could read, so there is nothing to show. TenderLens never fills in a date.</Empty></div>;
  return (
    <div className="grid gap-5">
      <section className="card card-pad grid gap-3" aria-label="Calendar">
        <div className="flex items-center justify-between">
          <button className="btn btn-icon" aria-label="Previous month" onClick={() => step(-1)}><ChevronLeft size={18} /></button>
          <h2 className="text-lg" aria-live="polite">{MONTHS[ym.m]} {ym.y}</h2>
          <button className="btn btn-icon" aria-label="Next month" onClick={() => step(1)}><ChevronRight size={18} /></button>
        </div>
        <div className="grid grid-cols-7 gap-px text-center hint" aria-hidden>{DOW.map((d) => <div key={d}>{d}</div>)}</div>
        <div className="grid grid-cols-7 gap-px" role="grid">
          {cells.map((c) => (
            <button key={c.date} role="gridcell" className="cal-cell text-left" data-out={!c.inMonth} aria-pressed={sel === c.date} aria-label={`${c.date}${c.items.length ? `, ${c.items.length} event${c.items.length > 1 ? "s" : ""}` : ""}`}
              style={{ cursor: c.items.length ? "pointer" : "default", outline: sel === c.date ? "2px solid var(--blue)" : undefined }} onClick={() => c.items.length && setSel(sel === c.date ? null : c.date)}>
              <span className={c.items.length ? "font-semibold" : "mute"}>{Number(c.date.slice(8))}</span>
              {c.items.slice(0, 2).map((i, k) => <span key={k} className={`badge ${TONE[i.state]} block truncate mt-1`} style={{ fontSize: "0.66rem", padding: "1px 5px" }}>{i.kindLabel.split(" ")[0]}</span>)}
              {c.items.length > 2 && <span className="hint">+{c.items.length - 2}</span>}
            </button>
          ))}
        </div>
        {sel && <button className="btn btn-sm justify-self-start" onClick={() => setSel(null)}>Show all dates</button>}
      </section>

      <section className="grid gap-3" aria-label="Dates">
        {shown.map((d, i) => (
          <article key={i} className="card card-pad grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0"><div className="font-semibold">{d.kindLabel}</div>{linkDocs ? <Link href={`/app/tender/?id=${d.docId}`} className="text-sm break-words">{d.docTitle}</Link> : null}</div>
              <span className={`badge ${TONE[d.state]}`}>{d.statusLabel}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm"><strong>{formatDate(d.iso)}</strong>{!d.hasTime && <span className="hint">no time stated</span>}<EvidenceTab evidence={d.evidence} /></div>
            <p className="hint break-words">{d.text}</p>
          </article>
        ))}
      </section>
    </div>
  );
}

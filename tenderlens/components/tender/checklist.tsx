"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Trash2, Pencil, Check, Download, CloudOff, Cloud, X } from "lucide-react";
import { CHECKLIST_CATEGORIES, type ChecklistCategory, type ChecklistItem } from "@/lib/core/types";
import { generateChecklist, mergeChecklist, newCustomItem, progress } from "@/lib/core/checklist";
import { api, saveBlob, type DocFull } from "@/lib/client/api";
import { toCsv } from "@/lib/report/csv";
import { Busy, ErrorBox, Progress } from "../ui";

/** Loads the saved checklist, adds any items the analysis now implies (never touching what the user already did), and saves after every change. */
export function useChecklist(doc: DocFull) {
  const [items, setItems] = useState<ChecklistItem[] | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<"saved" | "saving" | "failed">("saved");
  const latest = useRef<ChecklistItem[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    let live = true;
    api.getChecklist(doc.id).then(async (existing) => {
      const merged = doc.analysis ? mergeChecklist(existing, generateChecklist(doc.analysis, doc.kind)) : existing;
      if (!live) return;
      latest.current = merged; setItems(merged);
      if (merged.length !== existing.length) { try { await api.saveChecklist(doc.id, merged); } catch { if (live) setSaved("failed"); } }
    }).catch((e: Error) => live && setError(e.message));
    return () => { live = false; clearTimeout(timer.current); };
  }, [doc.id, doc.analysis, doc.kind]);

  const flush = useCallback(async () => {
    if (!latest.current) return;
    setSaved("saving");
    try { await api.saveChecklist(doc.id, latest.current); setSaved("saved"); } catch { setSaved("failed"); }
  }, [doc.id]);
  const update = useCallback((next: ChecklistItem[]) => {
    const withPos = next.map((x, i) => ({ ...x, position: i }));
    latest.current = withPos; setItems(withPos); setSaved("saving");
    clearTimeout(timer.current); timer.current = setTimeout(() => void flush(), 500);
  }, [flush]);
  useEffect(() => { const h = () => { if (saved === "saving") void flush(); }; window.addEventListener("pagehide", h); return () => window.removeEventListener("pagehide", h); }, [saved, flush]);
  return { items, error, saved, update, retry: flush };
}

export function Checklist({ doc, ck }: { doc: DocFull; ck: ReturnType<typeof useChecklist> }) {
  const { items, error, saved, update, retry } = ck;
  const [cat, setCat] = useState<ChecklistCategory>("Company documents");
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  if (error) return <ErrorBox message={error} />;
  if (!items) return <Busy label="Loading checklist" />;
  const pr = progress(items);
  const exportCsv = () => saveBlob(new Blob([toCsv([["Category", "Item", "Source", "Done", "Added by you"], ...items.map((i) => [i.category, i.text, i.sourceRef ?? "", i.done ? "Yes" : "No", i.custom ? "Yes" : "No"])])], { type: "text/csv;charset=utf-8" }), `checklist-${(doc.title || doc.name).replace(/[^\w]+/g, "-").slice(0, 40)}.csv`);

  return (
    <div className="grid gap-5">
      <div className="card card-pad grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg">Compliance checklist</h2><p className="hint">Built from the tender&apos;s own document list and requirements. Tick items as you prepare them.</p></div>
          <div className="flex items-center gap-3"><span className="hint flex items-center gap-1.5" aria-live="polite">{saved === "failed" ? <><CloudOff size={14} style={{ color: "var(--bad)" }} /> Not saved <button className="btn btn-sm" onClick={() => void retry()}>Retry</button></> : <><Cloud size={14} /> {saved === "saving" ? "Saving" : "Saved"}</>}</span><button className="btn btn-sm" onClick={exportCsv}><Download size={14} /> CSV</button></div>
        </div>
        <Progress pct={pr.pct} label="Checklist progress" />
        <div className="text-sm t2">{pr.done} of {pr.total} done ({pr.pct}%)</div>
      </div>

      {CHECKLIST_CATEGORIES.map((c) => {
        const list = items.filter((i) => i.category === c);
        if (!list.length) return null;
        const p = progress(list);
        return (
          <section key={c} className="card card-pad grid gap-1" aria-labelledby={`c-${c}`}>
            <div className="flex items-center justify-between mb-1"><h3 id={`c-${c}`} className="text-base">{c}</h3><span className="hint">{p.done}/{p.total}</span></div>
            <ul className="list-none p-0 m-0 grid">
              {list.map((i) => (
                <li key={i.id} className="flex items-start gap-3 py-2.5 hairline first:border-0">
                  <input type="checkbox" className="mt-1.5 shrink-0" style={{ width: 18, height: 18 }} checked={i.done} id={`i-${i.id}`} onChange={(e) => update(items.map((x) => (x.id === i.id ? { ...x, done: e.target.checked } : x)))} />
                  {editing === i.id ? (
                    <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) update(items.map((x) => (x.id === i.id ? { ...x, text: draft.trim().slice(0, 600) } : x))); setEditing(null); }}>
                      <input className="input" aria-label="Edit item" value={draft} maxLength={600} autoFocus onChange={(e) => setDraft(e.target.value)} /><button className="btn btn-icon" aria-label="Save"><Check size={16} /></button><button type="button" className="btn btn-icon" aria-label="Cancel" onClick={() => setEditing(null)}><X size={16} /></button>
                    </form>
                  ) : (
                    <>
                      <label htmlFor={`i-${i.id}`} className="flex-1 min-w-0 cursor-pointer"><span className="break-words" style={{ textDecoration: i.done ? "line-through" : undefined, opacity: i.done ? 0.65 : 1 }}>{i.text}</span>{(i.sourceRef || i.custom) && <span className="hint block">{i.custom ? "Added by you" : i.sourceRef}</span>}</label>
                      <button className="btn btn-ghost btn-icon" aria-label={`Edit ${i.text}`} onClick={() => { setEditing(i.id); setDraft(i.text); }}><Pencil size={15} /></button>
                      <button className="btn btn-ghost btn-icon" aria-label={`Remove ${i.text}`} onClick={() => update(items.filter((x) => x.id !== i.id))}><Trash2 size={15} /></button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {items.length === 0 && <p className="mute">No items yet. The tender did not list documents in a form TenderLens could read, so add your own below.</p>}

      <form className="card card-pad grid gap-3 md:grid-cols-[1fr_2fr_auto] items-end" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; update([...items, newCustomItem(cat, text.slice(0, 600), items.length)]); setText(""); }}>
        <div className="field"><label htmlFor="nc">Category</label><select id="nc" className="input" value={cat} onChange={(e) => setCat(e.target.value as ChecklistCategory)}>{CHECKLIST_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div className="field"><label htmlFor="nt2">Add your own item</label><input id="nt2" className="input" maxLength={600} value={text} onChange={(e) => setText(e.target.value)} placeholder="For example, courier the original EMD" /></div>
        <button className="btn btn-primary" disabled={!text.trim()}><Plus size={16} /> Add</button>
      </form>
    </div>
  );
}

"use client";
import { useRef, useState } from "react";
import { Download, GitCompare, Plus, Trash2, Upload } from "lucide-react";
import { Button, Chip, Disclaimer, Empty, formatDateTime, Input, PageHeader, Panel, PanelTitle, Tabs, cx } from "@/components/ui";
import { authorsShort, paperHref } from "@/components/PublicationCard";
import { storageAvailable, useWorkspace, ws } from "@/lib/workspace";
import { downloadText, toBibtex, toCsv } from "@/lib/report";

type Tab = "saved" | "history" | "comparisons" | "documents" | "data";

export default function WorkspacePage() {
  const w = useWorkspace();
  const [tab, setTab] = useState<Tab>("saved");
  const [col, setCol] = useState<string>("");
  const [newCol, setNewCol] = useState("");
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const shown = col ? w.saved.filter((s) => s.collections.includes(col)) : w.saved;

  return (
    <>
      <PageHeader title="Personal research workspace" description="Saved publications, collections, history and exports. No account needed." />
      <Disclaimer>
        Your workspace is stored only in this browser (localStorage). It does not sync across devices or browsers and is lost if you clear site data. Use Export to keep a copy.
        {!storageAvailable() && " Browser storage is currently unavailable, so changes will not persist."}
      </Disclaimer>
      <div className="mt-6">
        <Tabs
          label="Workspace sections"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "saved", label: "Saved research", count: w.saved.length },
            { value: "history", label: "History", count: w.recentEntities.length + w.recentSearches.length },
            { value: "comparisons", label: "Comparisons", count: w.comparisons.length },
            { value: "documents", label: "Documents", count: w.documents.length },
            { value: "data", label: "Export and settings" },
          ]}
        />
      </div>
      <div className="mt-6">
        {tab === "saved" && (
          <div className="grid xl:grid-cols-[260px_minmax(0,1fr)] gap-6">
            <aside>
              <h2 className="text-[15px] text-white mb-2">Collections</h2>
              <ul className="space-y-0.5 mb-3">
                <li>
                  <button onClick={() => setCol("")} className={cx("w-full text-left rounded-lg px-3 py-1.5 text-sm", !col ? "bg-cyan/10 text-white" : "text-soft/80 hover:bg-white/5")}>
                    All saved <span className="text-muted text-xs">{w.saved.length}</span>
                  </button>
                </li>
                {w.collections.map((c) => (
                  <li key={c.id} className="flex items-center gap-1">
                    <button onClick={() => setCol(c.id)} className={cx("flex-1 text-left rounded-lg px-3 py-1.5 text-sm", col === c.id ? "bg-cyan/10 text-white" : "text-soft/80 hover:bg-white/5")}>
                      {c.name} <span className="text-muted text-xs">{w.saved.filter((s) => s.collections.includes(c.id)).length}</span>
                    </button>
                    <button onClick={() => { if (confirm(`Delete collection "${c.name}"? Saved publications stay saved.`)) { ws.deleteCollection(c.id); setCol(""); } }} className="p-1 text-muted hover:text-danger" aria-label={`Delete collection ${c.name}`}>
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
              </ul>
              <form onSubmit={(e) => { e.preventDefault(); if (newCol.trim()) { ws.createCollection(newCol.trim()); setNewCol(""); } }} className="flex gap-1.5">
                <div className="flex-1"><Input aria-label="New collection name" placeholder="New collection" value={newCol} onChange={(e) => setNewCol(e.target.value)} /></div>
                <Button type="submit" aria-label="Create collection"><Plus size={15} /></Button>
              </form>
            </aside>
            <div>
              {shown.length === 0 ? (
                <Empty title={col ? "This collection is empty." : "No saved publications yet."}>Save publications from the <a className="text-cyan hover:underline" href="/research/">research explorer</a>.</Empty>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2 mb-4">
                    <Button size="sm" onClick={() => downloadText("synbiox-saved.bib", toBibtex(shown.map((s) => s.pub)), "application/x-bibtex")}><Download size={14} /> BibTeX</Button>
                    <Button size="sm" onClick={() => downloadText("synbiox-saved.csv", toCsv(shown.map((s) => s.pub)), "text/csv")}><Download size={14} /> CSV</Button>
                    <a href="/reports/" className="inline-flex items-center h-8 px-3 rounded-lg border border-line text-[13px] hover:border-cyan/50">Create a report</a>
                  </div>
                  <ul className="flex flex-col gap-3">
                    {shown.map((s) => (
                      <li key={s.pub.id} className="rounded-2xl border border-line/80 bg-deep/55 p-4">
                        <a href={paperHref(s.pub)} className="text-[15.5px] text-white hover:text-cyan leading-snug">{s.pub.title}</a>
                        <p className="text-[13px] text-muted mt-1">{authorsShort(s.pub, 3)}{s.pub.journal ? `, ${s.pub.journal}` : ""}{s.pub.pubYear ? ` (${s.pub.pubYear})` : ""}. Saved {formatDateTime(s.savedAt)}.</p>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {w.collections.map((c) => (
                            <button key={c.id} onClick={() => ws.toggleInCollection(s.pub.id, c.id)} aria-pressed={s.collections.includes(c.id)} className={cx("rounded-full border px-2.5 py-0.5 text-xs", s.collections.includes(c.id) ? "border-cyan/60 text-cyan bg-cyan/10" : "border-line text-muted hover:text-soft")}>
                              {c.name}
                            </button>
                          ))}
                        </div>
                        <textarea defaultValue={s.note ?? ""} onBlur={(e) => ws.setNote(s.pub.id, e.target.value.slice(0, 2000))} placeholder="Add a private note" aria-label={`Note for ${s.pub.title}`} rows={1} className="mt-3 w-full rounded-lg bg-navy/60 border border-line px-3 py-2 text-[13.5px] resize-y" />
                        <div className="flex gap-2 mt-2">
                          <Button size="sm" onClick={() => ws.toggleCompare(s.pub)} disabled={!w.compare.some((x) => x.id === s.pub.id) && w.compare.length >= 5}>
                            <GitCompare size={14} /> {w.compare.some((x) => x.id === s.pub.id) ? "In comparison" : "Compare"}
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => ws.toggleSave(s.pub)}><Trash2 size={14} /> Remove</Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        )}

        {tab === "history" && (
          <div className="grid lg:grid-cols-2 gap-6">
            <Panel>
              <PanelTitle>Recently viewed</PanelTitle>
              {w.recentEntities.length ? (
                <ul className="divide-y divide-line/50">
                  {w.recentEntities.map((e) => (
                    <li key={e.type + e.id} className="py-2 flex items-start justify-between gap-3">
                      <a href={e.href} className="text-[13.5px] text-soft hover:text-cyan line-clamp-2">{e.label}</a>
                      <Chip className="shrink-0">{e.type}</Chip>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">Nothing yet.</p>}
            </Panel>
            <Panel>
              <PanelTitle aside={<Button size="sm" variant="subtle" onClick={ws.clearHistory}>Clear history</Button>}>Recent searches</PanelTitle>
              {w.recentSearches.length ? (
                <ul className="divide-y divide-line/50">
                  {w.recentSearches.map((s) => (
                    <li key={s.module + s.query} className="py-2 flex justify-between gap-3">
                      <a href={s.href} className="text-[13.5px] text-soft hover:text-cyan">{s.query}</a>
                      <span className="text-xs text-muted shrink-0">{s.module}, {formatDateTime(s.at)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">Nothing yet.</p>}
            </Panel>
          </div>
        )}

        {tab === "comparisons" && (
          w.comparisons.length ? (
            <ul className="flex flex-col gap-3">
              {w.comparisons.map((c) => (
                <li key={c.id} className="rounded-2xl border border-line/80 bg-deep/55 p-4">
                  <p className="text-sm text-white">{c.papers.map((p) => p.title).join(" vs ")}</p>
                  <p className="text-xs text-muted mt-1">{formatDateTime(c.at)}, {c.mode} mode. Open the <a href="/compare/" className="text-cyan hover:underline">comparison page</a> to view it, or include it in a <a href="/reports/" className="text-cyan hover:underline">report</a>.</p>
                </li>
              ))}
            </ul>
          ) : <Empty title="No comparisons yet."><a href="/compare/" className="text-cyan hover:underline">Compare publications</a></Empty>
        )}

        {tab === "documents" && (
          w.documents.length ? (
            <ul className="flex flex-col gap-2">
              {w.documents.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3">
                  <div>
                    <p className="text-sm text-white">{d.name}</p>
                    <p className="text-xs text-muted">{d.charCount.toLocaleString("en")} characters, uploaded {formatDateTime(d.uploadedAt)}, expires {formatDateTime(d.expiresAt)}</p>
                  </div>
                  <Button size="sm" variant="danger" onClick={() => ws.removeDocument(d.id)}><Trash2 size={14} /></Button>
                </li>
              ))}
            </ul>
          ) : <Empty title="No documents uploaded.">Upload PDFs, DOCX or TXT files in the <a href="/assistant/" className="text-cyan hover:underline">AI research assistant</a>.</Empty>
        )}

        {tab === "data" && (
          <div className="grid lg:grid-cols-2 gap-6">
            <Panel>
              <PanelTitle>Export or move your workspace</PanelTitle>
              <p className="text-sm text-muted mb-4">Download everything as JSON, then import it in another browser to move your workspace.</p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => downloadText(`synbiox-workspace-${new Date().toISOString().slice(0, 10)}.json`, ws.exportJson(), "application/json")}><Download size={15} /> Export JSON</Button>
                <input ref={fileRef} type="file" accept=".json,application/json" className="sr-only" id="ws-import" onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    if (!confirm("Importing replaces your current workspace in this browser. Continue?")) return;
                    ws.importJson(await f.text());
                    setImportMsg("Workspace imported.");
                  } catch (er) {
                    setImportMsg((er as Error).message);
                  } finally {
                    if (fileRef.current) fileRef.current.value = "";
                  }
                }} />
                <label htmlFor="ws-import" className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-line text-sm cursor-pointer hover:border-cyan/60"><Upload size={15} /> Import JSON</label>
              </div>
              {importMsg && <p className="text-sm mt-3" role="status">{importMsg}</p>}
            </Panel>
            <Panel>
              <PanelTitle>Clear workspace</PanelTitle>
              <p className="text-sm text-muted mb-4">Removes saved research, collections, history, comparisons and document references from this browser. This cannot be undone.</p>
              <Button variant="danger" onClick={() => { if (confirm("Permanently clear your SynBioX workspace in this browser?")) ws.clearAll(); }}><Trash2 size={15} /> Clear everything</Button>
            </Panel>
          </div>
        )}
      </div>
    </>
  );
}

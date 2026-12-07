"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Download, Trash2, RotateCw, Eye, Undo2, FileUp, Library as LibIcon, ArrowDownUp } from "lucide-react";
import { PageHead } from "@/components/shell";
import { Busy, Confirm, Empty, ErrorBox, Modal, Progress, useAsync, useNow, useToast } from "@/components/ui";
import { StatusBadge, DeadlineBadge } from "@/components/tender-bits";
import { api, downloadFrom, fetchBlob, type DocSummary } from "@/lib/client/api";
import { reanalyse, friendlyError, type Progress as P } from "@/lib/client/pipeline";
import { getPrefs } from "@/lib/client/storage";
import { fmtBytes, ago, kindLabel } from "@/lib/client/format";
import { TENDER_STATUS_LABELS, type TenderStatus } from "@/lib/core/types";
import { formatRupees } from "@/lib/core/money";

type Sort = "newest" | "oldest" | "deadline" | "name" | "value";

export default function LibraryPage() {
  const toast = useToast();
  const [showDeleted, setShowDeleted] = useState(false);
  const { data, error, loading, reload } = useAsync(() => api.listDocs(showDeleted), [showDeleted]);
  const [q, setQ] = useState(""); const [status, setStatus] = useState<TenderStatus | "all">("all"); const [kind, setKind] = useState("all"); const [sort, setSort] = useState<Sort>("newest");
  const [del, setDel] = useState<DocSummary | null>(null); const [purge, setPurge] = useState<DocSummary | null>(null);
  const [prev, setPrev] = useState<{ doc: DocSummary; url?: string; text?: string; err?: string } | null>(null);
  const [busy, setBusy] = useState<{ id: string; p: P } | null>(null);
  const now = useNow();

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const f = (data ?? []).filter((d) => (status === "all" || d.tenderStatus === status) && (kind === "all" || d.kind === kind) && (!term || [d.name, d.title, d.referenceNo, d.authority].some((s) => s?.toLowerCase().includes(term))));
    const by: Record<Sort, (a: DocSummary, b: DocSummary) => number> = {
      newest: (a, b) => b.createdAt.localeCompare(a.createdAt), oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
      deadline: (a, b) => (a.deadline ? Date.parse(a.deadline) : Infinity) - (b.deadline ? Date.parse(b.deadline) : Infinity),
      name: (a, b) => (a.title || a.name).localeCompare(b.title || b.name), value: (a, b) => (b.estValue ?? -1) - (a.estValue ?? -1),
    };
    return [...f].sort(by[sort]);
  }, [data, q, status, kind, sort]);

  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast(ok, "ok"); reload(); } catch (e) { toast((e as Error).message, "err"); } };

  const openPreview = async (d: DocSummary) => {
    setPrev({ doc: d });
    try {
      if (d.kind === "pdf") setPrev({ doc: d, url: URL.createObjectURL(await fetchBlob(`/documents/${d.id}/file?inline=1`)) });
      else { const pages = await api.pages(d.id); setPrev({ doc: d, text: pages.map((p) => p.text).join("\n\n").slice(0, 60_000) }); }
    } catch (e) { setPrev({ doc: d, err: (e as Error).message }); }
  };
  const closePreview = () => { if (prev?.url) URL.revokeObjectURL(prev.url); setPrev(null); };

  return (
    <div className="page">
      <PageHead title="Library" sub="Every tender in this workspace. Search, filter, open, download, reanalyse or delete." actions={<Link className="btn btn-primary" href="/app/analyse/"><FileUp size={16} /> Add tender</Link>} />

      <div className="card card-pad grid gap-4 mb-5">
        <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className="field"><label htmlFor="lq">Search</label><div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 mute" aria-hidden /><input id="lq" className="input" style={{ paddingLeft: 36 }} placeholder="Title, reference number, authority or file name" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
          <div className="field"><label htmlFor="ls">Status</label><select id="ls" className="input" value={status} onChange={(e) => setStatus(e.target.value as TenderStatus | "all")}><option value="all">All</option>{Object.entries(TENDER_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div className="field"><label htmlFor="lk">File type</label><select id="lk" className="input" value={kind} onChange={(e) => setKind(e.target.value)}><option value="all">All</option><option value="pdf">PDF</option><option value="docx">DOCX</option><option value="txt">TXT</option></select></div>
          <div className="field"><label htmlFor="lo">Sort by</label><select id="lo" className="input" value={sort} onChange={(e) => setSort(e.target.value as Sort)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="deadline">Nearest deadline</option><option value="value">Highest value</option><option value="name">Name</option></select></div>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showDeleted} onChange={(e) => setShowDeleted(e.target.checked)} /> Show recently deleted</label>
      </div>

      {loading ? <Busy /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data?.length ? (
        <div className="card"><Empty icon={<LibIcon size={40} />} title={showDeleted ? "Nothing deleted" : "Your library is empty"} action={!showDeleted ? <Link className="btn btn-primary" href="/app/analyse/">Analyse a tender</Link> : undefined}>{showDeleted ? "Deleted tenders stay here until you remove them permanently." : "Tenders you add will be listed here."}</Empty></div>
      ) : rows.length === 0 ? <div className="card"><Empty title="No tender matches" action={<button className="btn" onClick={() => { setQ(""); setStatus("all"); setKind("all"); }}>Clear filters</button>}>Try a different word or clear the filters.</Empty></div> : (
        <div className="grid gap-3">
          <p className="hint flex items-center gap-1.5" aria-live="polite"><ArrowDownUp size={13} /> {rows.length} of {data.length} shown</p>
          {rows.map((d) => (
            <article key={d.id} className="card card-pad grid gap-3 rise">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 grid gap-1">
                  {d.deletedAt ? <h2 className="text-lg break-words">{d.title || d.name}</h2> : <h2 className="text-lg break-words"><Link href={`/app/tender/?id=${d.id}`} style={{ color: "var(--text)" }}>{d.title || d.name}</Link></h2>}
                  <div className="hint break-words">{[d.authority, d.referenceNo].filter(Boolean).join(" · ") || d.name}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2"><StatusBadge status={d.tenderStatus} /><span className="badge">{kindLabel[d.kind]}</span>{d.processing !== "analysed" && <span className="badge b-warn">Not analysed</span>}</div>
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm t2">
                <span>{d.estValue ? formatRupees(d.estValue) : "Value not specified"}</span><span>{d.pageCount} pages · {fmtBytes(d.size)}</span><span>Added {ago(d.createdAt)}</span>{!d.deletedAt && <DeadlineBadge iso={d.deadline} now={now} />}
              </div>
              {busy?.id === d.id && <div className="grid gap-1"><Progress pct={busy.p.pct} label="Reanalysing" /><span className="hint">{busy.p.label}</span></div>}
              <div className="flex flex-wrap gap-2">
                {d.deletedAt ? (
                  <><button className="btn btn-sm" onClick={() => act(() => api.patchDoc(d.id, { restore: true }), "Restored")}><Undo2 size={14} /> Restore</button><button className="btn btn-sm btn-danger" onClick={() => setPurge(d)}><Trash2 size={14} /> Delete permanently</button></>
                ) : (
                  <>
                    <Link className="btn btn-sm btn-primary" href={`/app/tender/?id=${d.id}`}>Open</Link>
                    <button className="btn btn-sm" onClick={() => void openPreview(d)}><Eye size={14} /> Preview</button>
                    <button className="btn btn-sm" onClick={() => act(() => downloadFrom(`/documents/${d.id}/file`, d.name), "Download started")}><Download size={14} /> Download</button>
                    <button className="btn btn-sm" disabled={!!busy} onClick={async () => { setBusy({ id: d.id, p: { stage: "reading", pct: 5, label: "Starting" } }); try { await reanalyse(d.id, d.name, d.kind, getPrefs().aiEnabled && getPrefs().aiConsent, (p) => setBusy({ id: d.id, p })); toast("Reanalysed", "ok"); reload(); } catch (e) { toast(friendlyError(e), "err"); } finally { setBusy(null); } }}><RotateCw size={14} /> Reanalyse</button>
                    <button className="btn btn-sm btn-danger" onClick={() => setDel(d)}><Trash2 size={14} /> Delete</button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <Confirm open={!!del} onClose={() => setDel(null)} title="Delete this tender?" confirmLabel="Move to Recently deleted" danger
        body={<>“{del?.title || del?.name}” will move to Recently deleted. You can restore it from there.</>} onConfirm={() => del && void act(() => api.deleteDoc(del.id), "Moved to Recently deleted")} />
      <Confirm open={!!purge} onClose={() => setPurge(null)} title="Delete permanently?" confirmLabel="Delete permanently" danger
        body={<>“{purge?.title || purge?.name}”, its file, checklist and reports will be removed for good. This cannot be undone.</>} onConfirm={() => purge && void act(() => api.deleteDoc(purge.id, true), "Deleted permanently")} />
      <Modal open={!!prev} onClose={closePreview} title={prev?.doc.name ?? ""}>
        {prev?.err ? <p role="alert" style={{ color: "var(--bad)" }}>{prev.err}</p> : prev?.url ? <iframe title={`Preview of ${prev.doc.name}`} src={prev.url} style={{ width: "100%", height: "60vh", border: "1px solid var(--line)", borderRadius: 10, background: "#fff" }} /> : prev?.text !== undefined ? <pre className="quote" style={{ maxHeight: "60vh", overflow: "auto", margin: 0 }}>{prev.text}{prev.text.length >= 60_000 ? "\n\n[Preview shortened. Download the file to read all of it.]" : ""}</pre> : <Busy />}
      </Modal>
    </div>
  );
}

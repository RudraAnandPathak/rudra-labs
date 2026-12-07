import { Fragment, useMemo, useState } from "react";
import { Callout, ErrorState, InfoTip, KindBadge, Loading, PageHeader, Section, StatusBadge } from "../components/ui";
import { api, getJson, useAsync } from "../lib/data";
import { fmtTime } from "../lib/format";
import type { SourceMeta, SourceStatus } from "../lib/shared/types";

interface LiveStatus { checked_at: string; results: { id: string; status: SourceStatus; latency_ms: number | null; detail: string }[] }

export default function DataObservatory() {
  const cat = useAsync(() => api.catalog());
  const live = useAsync(() => getJson<LiveStatus>("/api/status", { live: true, timeoutMs: 25000 }));
  const [open, setOpen] = useState<string | null>(null);
  const [domain, setDomain] = useState("all");
  const [q, setQ] = useState("");

  const sources = useMemo(() => {
    if (cat.status !== "ready") return [];
    const s = q.trim().toLowerCase();
    return cat.data.sources.filter(x => (domain === "all" || x.domain === domain) && (!s || `${x.dataset} ${x.provider} ${x.id}`.toLowerCase().includes(s)));
  }, [cat, domain, q]);

  if (cat.status === "loading") return <Loading />;
  if (cat.status === "error") return <div className="mx-auto max-w-7xl p-8"><ErrorState message={cat.error} onRetry={cat.reload} /></div>;
  const c = cat.data;
  const totalRecords = c.sources.reduce((s, x) => s + x.records, 0);
  const domains = ["all", ...new Set(c.sources.map(s => s.domain))];
  const liveMap = new Map(live.status === "ready" ? live.data.results.map(r => [r.id, r]) : []);

  return (
    <div>
      <PageHeader eyebrow="Module 12 · Data Observatory" title={<>Every dataset, <span className="italic text-lime">accounted for</span></>}
        intro="Provenance, coverage, update frequency, validation results and integration status for every source TerraPulse uses. Status values come from real retrieval attempts and validation checks, not from configuration.">
        <div className="grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
          <Metric label="Snapshot datasets" value={String(c.sources.length)} />
          <Metric label="Records" value={totalRecords.toLocaleString()} />
          <Metric label="Map layers tested" value={`${c.layers.filter(l => l.status === "operational").length}/${c.layers.length}`} />
          <Metric label="Last collection" value={fmtTime(c.generated_at.slice(0, 10))} />
        </div>
      </PageHeader>

      <Section kicker="Build-time snapshots" title="Scientific datasets" aside={
        <div className="flex flex-wrap gap-2">
          <input className="field w-56 py-1.5" placeholder="Filter datasets…" value={q} onChange={e => setQ(e.target.value)} aria-label="Filter datasets" />
          <select className="field w-40 py-1.5" value={domain} onChange={e => setDomain(e.target.value)} aria-label="Filter by domain">{domains.map(d => <option key={d} value={d}>{d === "all" ? "All domains" : d}</option>)}</select>
        </div>}>
        <p className="mb-3 text-xs text-mute">These datasets are retrieved, normalised and validated by the TerraPulse pipeline and published as static snapshots. “Operational” means the latest retrieval and validation succeeded on the collection date shown. Refresh by re-running the pipeline.</p>
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="border-b border-line text-left text-[11px] uppercase tracking-wider text-mute">
              <tr><th className="p-3 font-normal">Dataset</th><th className="p-3 font-normal">Type</th><th className="p-3 font-normal">Coverage · period</th><th className="p-3 text-right font-normal">Records</th><th className="p-3 font-normal">Collected</th><th className="p-3 font-normal">Validation</th><th className="p-3 font-normal">Status</th></tr>
            </thead>
            <tbody>
              {sources.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-mute">No datasets match the filter.</td></tr>}
              {sources.map(s => (
                <Fragment key={s.id}>
                  <tr className="cursor-pointer border-b border-line/60 hover:bg-forest/40" onClick={() => setOpen(o => (o === s.id ? null : s.id))} aria-expanded={open === s.id}>
                    <td className="p-3"><p className="text-ink">{s.dataset}</p><p className="text-xs text-mute">{s.provider}{s.intermediary ? ` · via ${s.intermediary}` : ""}</p></td>
                    <td className="p-3"><KindBadge kind={s.kind} /></td>
                    <td className="p-3 text-xs text-ink-2">{s.coverage}<br /><span className="text-mute">{s.period}</span></td>
                    <td className="num p-3 text-right text-ink">{s.records.toLocaleString()}</td>
                    <td className="p-3 text-xs text-ink-2">{s.collected_at ? fmtTime(s.collected_at) : "—"}</td>
                    <td className="p-3 text-xs"><ValidationPill status={s.validation.status} /></td>
                    <td className="p-3"><StatusBadge status={s.status} /></td>
                  </tr>
                  {open === s.id && <tr className="border-b border-line bg-charcoal/50"><td colSpan={7} className="p-4"><SourceDetail s={s} /></td></tr>}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section kicker="Runtime integrations" title="Live services" aside={live.status === "ready" ? <span className="text-xs text-mute">Checked {new Date(live.data.checked_at).toLocaleString()}</span> : null}>
        {live.status === "error" && <div className="mb-3"><Callout tone="warn" title="Live status check unavailable">{live.error} The live checks run in TerraPulse's Cloudflare Functions; statuses below show only what is configured.</Callout></div>}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {c.live_sources.map(l => {
            const r = liveMap.get(l.id);
            return (
              <div key={l.id} className="card card-pad">
                <div className="flex items-start justify-between gap-2"><p className="text-sm text-ink">{l.dataset}</p>{r ? <StatusBadge status={r.status} /> : live.status === "loading" ? <span className="text-xs text-mute">checking…</span> : <span className="text-xs text-mute">not checked</span>}</div>
                <p className="mt-1 text-xs text-mute">{l.provider}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2"><KindBadge kind={l.kind} /><code className="rounded bg-charcoal px-1.5 py-0.5 text-[10px] text-ink-2">{l.endpoint}</code></div>
                {l.credentials && <p className="mt-2 text-[11px] text-mute">Requires: <code className="text-ink-2">{l.credentials}</code> (server-side only)</p>}
                {r && <p className="mt-2 text-[11px] text-ink-2">{r.detail}{r.latency_ms !== null ? ` · ${r.latency_ms} ms` : ""}</p>}
              </div>
            );
          })}
        </div>
      </Section>

      <Section kicker="Satellite imagery" title="Map layers (NASA GIBS and others)">
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line text-left text-[11px] uppercase tracking-wider text-mute"><tr><th className="p-3 font-normal">Layer</th><th className="p-3 font-normal">Type</th><th className="p-3 font-normal">Available dates</th><th className="p-3 font-normal">Provider</th><th className="p-3 font-normal">Status</th></tr></thead>
            <tbody>{c.layers.map(l => (
              <tr key={l.id} className="border-b border-line/60">
                <td className="p-3"><p className="text-ink">{l.title}</p>{l.gibs_id && <code className="text-[10px] text-mute">{l.gibs_id}</code>}</td>
                <td className="p-3"><KindBadge kind={l.kind} /></td>
                <td className="p-3 font-mono text-xs text-ink-2">{l.time?.start ? `${l.time.start.slice(0, 10)} → ${(l.time.end ?? l.time.default).slice(0, 10)}` : "static"}</td>
                <td className="p-3 text-xs text-ink-2">{l.provider}</td>
                <td className="p-3"><StatusBadge status={l.status} /></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-mute">Each layer was verified by downloading a real tile during the data build. GIBS keeps only a rolling window for some near-real-time products (for example TROPOMI NO₂), shown in the date column.</p>
      </Section>

      <Section kicker="Independent checks" title="Cross-source consistency">
        <div className="grid gap-3 md:grid-cols-2">
          {c.cross_checks.map(x => (
            <div key={x.check} className="card card-pad"><div className="flex items-start justify-between gap-2"><p className="text-sm text-ink">{x.check}</p><ValidationPill status={x.passed ? "passed" : "warnings"} /></div><p className="num mt-2 text-xs text-ink-2">{x.detail}</p></div>
          ))}
        </div>
        {c.fetch_failures.length > 0 ? (
          <div className="mt-4"><Callout tone="warn" title={`${c.fetch_failures.length} retrieval failure(s) during the last build`}>{c.fetch_failures.map(f => <span key={f.url} className="block font-mono text-[11px]">{f.at} · {f.url} · {f.error}</span>)}</Callout></div>
        ) : <p className="mt-3 text-xs text-mute">No retrieval failures were logged during the last build (build time {c.build_seconds} s).</p>}
      </Section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-line bg-panel/70 p-3"><p className="text-[10px] uppercase tracking-wider text-mute">{label}</p><p className="num mt-1 text-xl text-ink">{value}</p></div>;
}

function ValidationPill({ status }: { status: string }) {
  const m: Record<string, string> = { passed: "text-lime border-lime/40", warnings: "text-warn border-warn/40", failed: "text-alert border-alert/40", not_run: "text-mute border-line" };
  return <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${m[status] ?? m.not_run}`}>{status.replace("_", " ")}</span>;
}

function SourceDetail({ s }: { s: SourceMeta }) {
  return (
    <div className="grid gap-4 text-xs md:grid-cols-2">
      <dl className="space-y-2">
        <div><dt className="text-mute">Original source</dt><dd><a className="link" href={s.origin_url} target="_blank" rel="noopener noreferrer">{s.origin_url}</a></dd></div>
        <div><dt className="text-mute">Retrieved from</dt><dd className="break-all font-mono text-[10px] text-ink-2">{s.url}</dd></div>
        <div><dt className="text-mute">Methodology</dt><dd className="text-ink-2">{s.methodology}</dd></div>
        <div><dt className="text-mute">Unit · update frequency</dt><dd className="text-ink-2">{s.unit} · {s.update_frequency}{s.baseline ? ` · baseline ${s.baseline}` : ""}</dd></div>
        <div><dt className="text-mute">Limitations</dt><dd><ul className="list-disc pl-4 text-ink-2">{s.limitations.map(l => <li key={l}>{l}</li>)}</ul></dd></div>
        {s.error && <div><dt className="text-mute">Last error</dt><dd className="text-alert">{s.error}</dd></div>}
      </dl>
      <div>
        <p className="mb-2 text-mute">Validation checks<InfoTip>Checks run on every build: schema, plausible physical ranges, duplicates, ordering, record counts, recency and (where relevant) country coverage and temporal gaps.</InfoTip></p>
        <ul className="space-y-1">{s.validation.checks.map((ch, i) => (
          <li key={i} className="flex gap-2"><span className={ch.passed ? "text-lime" : ch.severity === "error" ? "text-alert" : "text-warn"}>{ch.passed ? "✓" : "!"}</span><span className="text-ink-2">{ch.check}<span className="text-mute"> — {ch.detail}</span></span></li>
        ))}</ul>
      </div>
    </div>
  );
}

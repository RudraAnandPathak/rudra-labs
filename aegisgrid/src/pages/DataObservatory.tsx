import { useMemo, useState } from "react";
import { Callout, DeliveryBadge, EmptyState, ErrorState, Loading, PageHeader, Section, Select, StatusBadge } from "../components/ui";
import { api, download, getJson, useAsync } from "../lib/data";
import { CATEGORY_META, DELIVERY_META, fmt, fmtDate } from "../lib/format";
import { latestAtOrBefore, toCsv } from "../lib/shared/stats";
import type { Delivery, SourceEntry } from "../lib/shared/types";

interface LiveIndicator { code: string; title: string | null; retrieved_at: string; upstream_last_updated: string | null; data: Record<string, [number, number][]> }

export default function DataObservatory() {
  const catalog = useAsync(() => api.catalog());
  const [cat, setCat] = useState("all");
  const [delivery, setDelivery] = useState("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const sources = catalog.status === "ready" ? catalog.data.sources : [];
  const cats = useMemo(() => [...new Set(sources.map(s => s.category))].sort(), [sources]);
  const filtered = sources.filter(s => (cat === "all" || s.category === cat) && (delivery === "all" || s.delivery === delivery) && (!q || `${s.name} ${s.provider} ${s.code ?? ""}`.toLowerCase().includes(q.toLowerCase())));

  if (catalog.status === "loading") return <Loading />;
  if (catalog.status === "error") return <ErrorState message={catalog.error} onRetry={catalog.reload} />;
  const c = catalog.data;
  const checks = sources.flatMap(s => s.validation.checks);
  const warn = checks.filter(k => !k.passed && k.severity !== "error").length, failed = checks.filter(k => !k.passed && k.severity === "error").length;

  const exportCsv = () => download("aegisgrid_data_catalogue.csv", toCsv([
    ["id", "name", "provider", "category", "delivery", "status", "license", "format", "coverage", "period", "records", "collected", "upstream_last_updated", "url", "origin_url", "limitations", "validation_status"],
    ...sources.map(s => [s.id, s.name, s.provider, s.category, s.delivery, s.status, s.license, s.format, s.coverage, s.period, s.records, s.collected_at, s.upstream_updated, s.url, s.origin_url, s.limitations.join(" | "), s.validation.status]),
  ]));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader kicker="Module 13 · Data Observatory" title="Data Observatory" actions={<button className="btn" onClick={exportCsv}>Catalogue CSV</button>}>
        Every dataset AegisGrid uses: who publishes it, its licence, coverage, period, when it was collected, how it is delivered, what the validation pipeline found and what it cannot tell you.
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[["Datasets", String(sources.length)], ["Operational", String(sources.filter(s => s.status === "operational").length)], ["Validation checks", String(checks.length)],
          ["Warnings", String(warn)], ["Catalogue built", fmtDate(c.generated_at)]].map(([l, v]) => <div key={l} className="panel p-4"><div className="label">{l}</div><div className="num mt-1 text-xl">{v}</div></div>)}
      </div>
      {failed > 0 && <Callout tone="warn" title="Failed checks">{failed} validation checks failed. Affected datasets are marked partial.</Callout>}

      <Section title="Delivery types" kicker="How each figure reaches you">
        <dl className="grid gap-3 md:grid-cols-5">
          {(Object.keys(DELIVERY_META) as Delivery[]).map(d => <div key={d}><dt><DeliveryBadge delivery={d} /></dt><dd className="mt-1.5 text-xs leading-relaxed text-fog">{DELIVERY_META[d].hint}</dd></div>)}
        </dl>
      </Section>

      <Section title={`Datasets (${filtered.length})`} kicker="Integrated sources">
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <div><label htmlFor="dq" className="label mb-1 block">Search</label><input id="dq" className="field" placeholder="Name, provider or code" value={q} onChange={e => setQ(e.target.value.slice(0, 60))} /></div>
          <Select label="Category" value={cat} onChange={setCat}><option value="all">All</option>{cats.map(k => <option key={k} value={k}>{CATEGORY_META[k]?.label ?? k}</option>)}</Select>
          <Select label="Delivery" value={delivery} onChange={setDelivery}><option value="all">All</option>{(Object.keys(DELIVERY_META) as Delivery[]).map(d => <option key={d} value={d}>{DELIVERY_META[d].label}</option>)}</Select>
        </div>
        {filtered.length === 0 ? <EmptyState title="No datasets match" /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead><tr><th className="th">Dataset</th><th className="th">Provider</th><th className="th">Delivery</th><th className="th">Status</th><th className="th text-right">Records</th><th className="th">Period</th><th className="th">Collected</th><th className="th">Validation</th></tr></thead>
              <tbody>{filtered.map(s => [
                <tr key={s.id} className={open === s.id ? "bg-volt/5" : ""}>
                  <td className="td"><button className="text-left text-snow hover:text-volt-2" aria-expanded={open === s.id} onClick={() => setOpen(o => (o === s.id ? null : s.id))}>{s.name}</button><div className="text-[10px] text-fog">{CATEGORY_META[s.category]?.label ?? s.category}{s.code ? ` · ${s.code}` : ""}</div></td>
                  <td className="td text-xs text-steel">{s.provider}</td>
                  <td className="td"><DeliveryBadge delivery={s.delivery} /></td>
                  <td className="td"><StatusBadge status={s.status} /></td>
                  <td className="td num text-right">{s.records?.toLocaleString("en-US") ?? "—"}</td>
                  <td className="td num text-xs text-fog">{s.period ?? "—"}</td>
                  <td className="td num text-xs text-fog">{s.collected_at}</td>
                  <td className="td text-xs"><span className={s.validation.status === "passed" ? "text-ok" : s.validation.status === "failed" ? "text-bad" : "text-warn"}>{s.validation.status}</span> <span className="text-fog">({s.validation.checks.filter(k => k.passed).length}/{s.validation.checks.length})</span></td>
                </tr>,
                open === s.id && <tr key={`${s.id}-d`}><td colSpan={8} className="border-t border-rule bg-graphite p-4"><SourceDetail s={s} /></td></tr>,
              ])}</tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Live and cached API services" kicker="Server-side, credentials never sent to the browser">
        <ul className="grid gap-3 md:grid-cols-3">
          {c.live_sources.map(l => (
            <li key={l.id} className="rounded-md border border-rule p-3 text-sm">
              <div className="flex items-start justify-between gap-2"><span className="font-medium">{l.name}</span><DeliveryBadge delivery={l.delivery} /></div>
              <div className="mt-1 text-xs text-fog">{l.provider} · endpoint <code className="num text-steel">{l.endpoint}</code></div>
              <div className="mt-1 text-xs text-fog">Upstream: <span className="text-steel">{l.upstream}</span>{l.credentials ? ` · needs ${l.credentials}` : " · no credentials"}</div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Considered but not integrated" kicker="Licensing and availability">
        <ul className="flex flex-col gap-3">{c.not_integrated.map(n => <li key={n.name} className="text-sm"><b className="font-medium text-snow">{n.name}.</b> <span className="text-steel">{n.reason}</span></li>)}</ul>
        {c.fetch_failures.length > 0 && <div className="mt-4 text-xs text-warn">{c.fetch_failures.length} fetches failed during the last build: {c.fetch_failures.map(f => f.url).join(", ")}</div>}
      </Section>
    </div>
  );
}

function SourceDetail({ s }: { s: SourceEntry }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <dl className="grid grid-cols-[140px_1fr] gap-x-4 gap-y-1.5 text-xs">
        {([
          ["Provider", s.provider], ["Intermediary", s.intermediary], ["Licence", s.license], ["Format", s.format], ["Coverage", s.coverage], ["Temporal coverage", s.period],
          ["Unit", s.unit], ["Records", s.records?.toLocaleString("en-US")], ["Collected", fmtDate(s.collected_at)],
          ["Provider last update", s.upstream_updated ? fmtDate(s.upstream_updated) : "not published by the source"], ["Processing status", s.status.replace(/_/g, " ")],
        ] as [string, string | undefined][]).filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-fog">{k}</dt><dd className="text-steel">{v}</dd></div>)}
        <dt className="text-fog">Dataset page</dt><dd><a className="link break-all" href={s.origin_url} target="_blank" rel="noopener noreferrer">{s.origin_url}</a></dd>
        <dt className="text-fog">Fetched from</dt><dd className="num break-all text-[10.5px] text-fog">{s.url}</dd>
        {s.missing && <><dt className="text-fog">Country coverage</dt><dd className="text-steel">{s.missing.countries_with_any} of {s.missing.countries_total} with any value; {s.missing.countries_recent_5y} with a value in the last 5 years; median latest year {s.missing.median_latest_year ?? "—"}</dd></>}
        {s.error && <><dt className="text-bad">Error</dt><dd className="text-bad">{s.error}</dd></>}
      </dl>
      <div className="flex flex-col gap-3">
        {s.description && <p className="text-xs text-steel">{s.description}</p>}
        <div><div className="label mb-1">Limitations</div><ul className="list-disc pl-4 text-xs text-steel">{s.limitations.map(l => <li key={l}>{l}</li>)}</ul></div>
        <div>
          <div className="label mb-1">Validation checks</div>
          <ul className="text-xs">{s.validation.checks.map(k => <li key={k.check} className="flex gap-2 py-0.5"><span className={k.passed ? "text-ok" : k.severity === "error" ? "text-bad" : "text-warn"}>{k.passed ? "✓" : "!"}</span><span className="text-steel">{k.check}</span><span className="text-fog">– {k.detail}</span></li>)}</ul>
        </div>
        {s.code && s.id.startsWith("ind_") && s.intermediary === "World Bank WDI" && <LiveCheck s={s} />}
      </div>
    </div>
  );
}

/** Compare the snapshot with the World Bank API right now (via the cached server proxy). */
function LiveCheck({ s }: { s: SourceEntry }) {
  const [state, setState] = useState<{ s: "idle" } | { s: "loading" } | { s: "error"; e: string } | { s: "ok"; rows: { iso: string; snap: [number, number] | null; live: [number, number] | null }[]; at: string; upd: string | null }>({ s: "idle" });
  const run = async () => {
    setState({ s: "loading" });
    try {
      const isos = ["IND", "BRA", "NGA", "DEU", "IDN"];
      const [live, snap] = await Promise.all([getJson<LiveIndicator>(`/api/live/wb-indicator?code=${encodeURIComponent(s.code!)}&countries=${isos.join(";")}&start=2010&end=${new Date().getUTCFullYear()}`, { live: true }), api.indicator(s.id.replace(/^ind_/, ""))]);
      setState({ s: "ok", at: live.retrieved_at, upd: live.upstream_last_updated, rows: isos.map(iso => ({ iso, snap: latestAtOrBefore(snap.data[iso], 9999), live: latestAtOrBefore(live.data[iso], 9999) })) });
    } catch (e) { setState({ s: "error", e: (e as Error).message }); }
  };
  return (
    <div className="rounded-md border border-rule p-3">
      <div className="flex items-center justify-between gap-2"><span className="label">Compare with live API</span><button className="chip" onClick={run} disabled={state.s === "loading"}>{state.s === "loading" ? "Checking…" : "Run check"}</button></div>
      {state.s === "error" && <p className="mt-2 text-xs text-bad">{state.e}</p>}
      {state.s === "ok" && (
        <>
          <table className="mt-2 w-full text-xs"><thead><tr><th className="th">Country</th><th className="th text-right">Snapshot</th><th className="th text-right">Live API</th></tr></thead>
            <tbody>{state.rows.map(r => <tr key={r.iso}><td className="td text-steel">{r.iso}</td><td className="td num text-right">{r.snap ? `${fmt(r.snap[1])} (${r.snap[0]})` : "—"}</td><td className={`td num text-right ${r.snap && r.live && (r.snap[0] !== r.live[0] || Math.abs(r.snap[1] - r.live[1]) > 1e-6) ? "text-amber" : ""}`}>{r.live ? `${fmt(r.live[1])} (${r.live[0]})` : "—"}</td></tr>)}</tbody></table>
          <p className="mt-1 text-[10.5px] text-fog">Retrieved {fmtDate(state.at)} (cached up to 12 h){state.upd ? `; World Bank last updated ${fmtDate(state.upd)}` : ""}. Amber = differs from the snapshot.</p>
        </>
      )}
    </div>
  );
}

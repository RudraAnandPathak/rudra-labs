import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Topic } from '../../shared/context-build';
import { buildReport, cleanText, REPORT_TYPES, reportCsv, reportFileName, type Report, type ReportRequest, type ReportType } from '../../shared/report';
import { reportHtml } from '../../shared/report-html';
import { RANGE } from '../../shared/scenarios';
import { CountryPicker, Loading, Panel } from '../components/ui';
import { askAnalyst } from '../lib/analyst';
import { download, indicators, useCountries } from '../lib/data';
import { webSource } from '../lib/source';

type Scen = NonNullable<ReportRequest['scenario']>;
const SCEN: Record<Scen, { label: string; param: string; text: string; unit: string; range: readonly [number, number]; dflt: number }> = {
  oil: { label: 'Oil price shock', param: 'priceChangePct', text: 'Oil price change', unit: '%', range: RANGE.o1, dflt: 30 },
  fx: { label: 'Currency depreciation', param: 'depreciationPct', text: 'Depreciation against the US$', unit: '%', range: RANGE.f1, dflt: 15 },
  rates: { label: 'Interest rates', param: 'changePp', text: 'Interest-rate change', unit: 'pp', range: RANGE.r1, dflt: 2 },
  recession: { label: 'Global recession', param: 'worldGrowthShockPp', text: 'World growth shock', unit: 'pp', range: RANGE.c1, dflt: -3 },
  disruption: { label: 'Trade disruption', param: 'lossPct', text: 'Trade lost with the partner', unit: '%', range: RANGE.d2, dflt: 50 },
};
const NARRATIVE_TOPIC = (r: ReportRequest): Topic | null =>
  r.type === 'country' ? { type: 'country', iso3: r.iso3s[0] } : r.type === 'comparison' ? { type: 'compare', iso3s: r.iso3s } : r.type === 'risk' ? { type: 'risk', iso3s: r.iso3s }
  : r.type === 'trade' ? { type: 'trade', iso3: r.iso3s[0], partner: r.iso3s[1] } : r.type === 'scenario' && r.scenario ? { type: 'scenario', scenario: r.scenario, iso3: r.iso3s[0], params: r.params } : null;

export function ReportsPage() {
  const [sp] = useSearchParams(); const countries = useCountries();
  const p0 = sp.get('type') as ReportType | null; const c0 = (sp.get('countries') ?? '').split(',').filter((x) => /^[A-Z]{3}$/.test(x)).slice(0, 6);
  const [type, setType] = useState<ReportType>(REPORT_TYPES.some((t) => t.id === p0) ? p0! : 'country');
  const [sel, setSel] = useState<string[]>(c0.length ? c0 : ['IND']);
  const [inds, setInds] = useState<string[]>(['gdppc', 'growth', 'inflation']);
  const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [objective, setObjective] = useState('');
  const [scen, setScen] = useState<Scen>('oil'); const [val, setVal] = useState(SCEN.oil.dflt);
  const [rep, setRep] = useState<Report | null>(null); const [req, setReq] = useState<ReportRequest | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [ai, setAi] = useState<{ busy: boolean; msg?: string }>({ busy: false });
  const [pdfBusy, setPdfBusy] = useState(false);

  const spec = REPORT_TYPES.find((t) => t.id === type)!; const sc = SCEN[scen];
  const valid = sel.length >= spec.min && sel.length <= spec.max && (type !== 'scenario' || (Number.isFinite(val) && val >= sc.range[0] && val <= sc.range[1])) && (type !== 'custom' || inds.length > 0);
  const yf = from === '' ? undefined : Number(from), yt = to === '' ? undefined : Number(to); const yearsOk = (yf === undefined || (yf >= 1960 && yf <= 2100)) && (yt === undefined || (yt >= 1960 && yt <= 2100)) && (yf === undefined || yt === undefined || yf <= yt);
  const html = useMemo(() => (rep ? reportHtml(rep) : ''), [rep]);

  async function generate() {
    setBusy(true); setErr(null); setRep(null); setAi({ busy: false });
    const r: ReportRequest = { type, iso3s: sel, objective: cleanText(objective) || undefined, from: yf, to: yt,
      ...(type === 'custom' || type === 'comparison' ? { indicators: inds } : {}), ...(type === 'scenario' ? { scenario: scen, params: { [sc.param]: val } } : {}) };
    try { const out = await buildReport(r, webSource); setRep(out); setReq(r); } catch (e) { setErr((e as Error).message || 'The report could not be built.'); }
    setBusy(false);
  }
  async function narrate() {
    if (!rep || !req) return; const topic = NARRATIVE_TOPIC(req); if (!topic) return;
    setAi({ busy: true });
    const r = await askAnalyst('Write a short, factual summary of this data for a report. Separate observations from model results and mention missing data.', topic, []);
    if (r.status === 'verified' && r.answer) { setRep({ ...rep, narrative: { text: r.answer, model: r.model ?? 'Gemini', note: 'It was checked against the same data context as the analyst; the check catches numbers that are not in the data but cannot prove that every statement is correct.' } }); setAi({ busy: false, msg: 'Narrative added. Review it before sharing.' }); }
    else setAi({ busy: false, msg: r.status === 'limited' ? 'The model’s text could not be verified against the data, so no narrative was added. The report’s tables and charts are unaffected.' : r.message ?? 'The analyst is not available here. The report is complete without a narrative.' });
  }
  async function pdf() {
    if (!rep) return; setPdfBusy(true);
    try { const { reportPdfBytes } = await import('../lib/pdf'); const b = await reportPdfBytes(rep); const u = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); const a = document.createElement('a'); a.href = u; a.download = reportFileName(rep, 'pdf'); a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
    catch { setErr('The PDF could not be created in this browser. Use the HTML download and print it to PDF instead.'); }
    setPdfBusy(false);
  }
  const toggle = (id: string) => setInds((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 8 ? s : [...s, id]));
  const showInds = type === 'comparison' || type === 'custom';

  return (
    <div className="space-y-6">
      <header className="settle">
        <h1 className="text-3xl font-semibold tracking-tight">Research reports</h1>
        <p className="prose-note mt-1 max-w-3xl">Build a report from the platform’s data and download it as PDF, CSV or print-friendly HTML. Every figure, table and chart comes from the platform’s calculations; an AI narrative is optional, labelled, and checked against the same data.</p>
      </header>
      {countries.error && <Loading error={countries.error} what="countries" />}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[24rem_1fr]">
        <Panel title="Report setup">
          <div className="space-y-3">
            <div><label htmlFor="rtype" className="block text-xs font-medium text-muted">Report type</label>
              <select id="rtype" className="field w-full" value={type} onChange={(e) => { const t = e.target.value as ReportType; setType(t); const s = REPORT_TYPES.find((x) => x.id === t)!; setSel((c) => c.slice(0, s.max)); setRep(null); }}>{REPORT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
              <p className="mt-1 text-xs leading-5 text-muted">{spec.help}</p></div>
            {countries.data && <CountryPicker countries={countries.data.filter((c) => !c.aggregate)} selected={sel} onChange={(s) => setSel(s.slice(0, spec.max))} max={spec.max} label={spec.max === 1 ? 'Country' : `Countries (${spec.min} to ${spec.max})`} />}
            {sel.length < spec.min && <p role="status" className="text-xs text-muted">Select at least {spec.min} {spec.min === 1 ? 'country' : 'countries'}.</p>}
            {showInds && <fieldset><legend className="text-xs font-medium text-muted">Indicators (up to 8)</legend>
              <div className="mt-1 max-h-44 space-y-1 overflow-auto rounded border border-rule bg-panel/70 p-2">{indicators.map((i) => <label key={i.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={inds.includes(i.id)} onChange={() => toggle(i.id)} />{i.label}</label>)}</div></fieldset>}
            {type === 'scenario' && <>
              <div><label htmlFor="rsc" className="block text-xs font-medium text-muted">Scenario</label>
                <select id="rsc" className="field w-full" value={scen} onChange={(e) => { const s = e.target.value as Scen; setScen(s); setVal(SCEN[s].dflt); }}>{(Object.keys(SCEN) as Scen[]).map((k) => <option key={k} value={k}>{SCEN[k].label}</option>)}</select></div>
              <div><label htmlFor="rsv" className="block text-xs font-medium text-muted">{sc.text} ({sc.unit}); allowed {sc.range[0]} to {sc.range[1]}</label>
                <input id="rsv" type="number" className="field w-full" value={Number.isFinite(val) ? val : ''} onChange={(e) => setVal(e.target.value === '' ? NaN : Number(e.target.value))} /></div>
              <p className="text-xs leading-5 text-muted">Other assumptions use the scenario engine’s labelled defaults. Trade disruption uses the country’s largest import partner.</p></>}
            {(type === 'custom' || type === 'comparison' || type === 'trade') && <div className="grid grid-cols-2 gap-2">
              <div><label htmlFor="yf" className="block text-xs font-medium text-muted">From year</label><input id="yf" inputMode="numeric" className="field w-full" value={from} onChange={(e) => setFrom(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="first" /></div>
              <div><label htmlFor="yt" className="block text-xs font-medium text-muted">To year</label><input id="yt" inputMode="numeric" className="field w-full" value={to} onChange={(e) => setTo(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="latest" /></div>
              {!yearsOk && <p role="alert" className="col-span-2 text-xs text-loss">Enter years between 1960 and 2100, with the start before the end.</p>}</div>}
            <div><label htmlFor="obj" className="block text-xs font-medium text-muted">Objective (optional, up to 300 characters)</label>
              <textarea id="obj" className="field w-full" rows={2} maxLength={300} value={objective} onChange={(e) => setObjective(e.target.value)} placeholder={spec.help} /></div>
            <button type="button" className="btn" disabled={!valid || !yearsOk || busy} onClick={generate}>{busy ? 'Building report…' : 'Build report'}</button>
            {err && <p role="alert" className="text-sm text-loss">{err}</p>}
          </div>
        </Panel>
        <Panel title={rep ? rep.title : 'Report preview'} sub={rep ? rep.subtitle : 'Choose a report type and press Build report.'}
          actions={rep ? <>
            <button type="button" className="btn" onClick={pdf} disabled={pdfBusy}>{pdfBusy ? 'Creating PDF…' : 'Download PDF'}</button>
            <button type="button" className="btn-quiet" onClick={() => download(reportFileName(rep, 'csv'), reportCsv(rep))}>Download CSV</button>
            <button type="button" className="btn-quiet" onClick={() => download(reportFileName(rep, 'html'), html, 'text/html;charset=utf-8')}>Download HTML</button></> : undefined}>
          {!rep && !busy && <p className="text-sm text-muted">The preview appears here. Reports list their sources, data dates, methods and limitations.</p>}
          {busy && <p role="status" className="text-sm text-muted">Building report from the data files…</p>}
          {rep && <div className="space-y-3">
            <div className="noprint flex flex-wrap items-center gap-2 text-sm">
              <button type="button" className="btn-quiet" disabled={ai.busy || !!rep.narrative || !NARRATIVE_TOPIC(req!)} onClick={narrate}>{ai.busy ? 'Asking the analyst…' : rep.narrative ? 'Narrative added' : 'Add AI narrative'}</button>
              <span className="text-xs text-muted">Optional. English only. Needs the Gemini key on the deployment.</span></div>
            {ai.msg && <p role="status" className="text-sm text-muted">{ai.msg}</p>}
            <iframe title="Report preview" sandbox="" srcDoc={html} className="h-[70vh] w-full rounded border border-rule bg-white" />
            <p className="text-xs text-muted">PDF reports are in English only. For other languages, use the HTML download.</p></div>}
        </Panel>
      </div>
    </div>
  );
}

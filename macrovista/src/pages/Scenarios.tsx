import { reducedMotion } from '../components/motion';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AskAnalyst } from '../components/Analyst';
import { ModuleLinks } from '../components/ModuleLinks';
import { RANGE, buildBaseline, currencyDepreciation, DISRUPT_DEFAULTS, FX_DEFAULTS, globalRecession, interestRates, oilShock, OIL_DEFAULTS, olsBeta, RATE_DEFAULTS, RECESSION_DEFAULTS, regionExposure, tradeDisruption, type Baseline, type Origin, type Result, type Row } from '../../shared/scenarios';
import { partnerBreakdown } from '../../shared/trade';
import { toCsv } from '../../shared/stats';
import { Loading, Panel } from '../components/ui';
import { download, PALETTE, TIP, useCountries, useSeriesMany } from '../lib/data';
import { useTrade, useTradeIndex } from '../lib/trade';

const SERIES = ['gdp', 'imports', 'exports', 'growth', 'inflation', 'debt', 'extdebt', 'gcf', 'consp', 'realrate', 'unemployment', 'cab'];
const TABS = [['oil', 'Oil price shock'], ['fx', 'Currency depreciation'], ['rates', 'Interest rates'], ['recession', 'Global recession'], ['disruption', 'Trade disruption']] as const;
type Tab = (typeof TABS)[number][0];

const within = (v: number, r: readonly [number, number]) => Number.isFinite(v) && v >= r[0] && v <= r[1];

const BADGE: Record<Origin, { text: string; cls: string }> = {
  observation: { text: 'Observation', cls: 'bg-gain/10 text-gain' },
  assumption: { text: 'Your assumption', cls: 'bg-amber/15 text-amber' },
  model: { text: 'Model result', cls: 'bg-cobalt-wash text-cobalt-deep' },
};
export const Badge = ({ o }: { o: Origin }) => <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${BADGE[o].cls}`}>{BADGE[o].text}</span>;

function Param({ id, label, unit, min, max, step, value, onChange, hint }: { id: string; label: string; unit: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; hint: string }) {
  const bad = !Number.isFinite(value) || value < min || value > max;
  return (
    <div className="border-b border-rule py-3 last:border-0">
      <div className="flex items-center justify-between gap-2"><label htmlFor={id} className="text-sm font-medium">{label}</label><Badge o="assumption" /></div>
      <div className="mt-1 flex items-center gap-3">
        <input aria-label={`${label}, slider`} type="range" min={min} max={max} step={step} value={Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min} onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1 accent-cobalt" />
        <div className="flex shrink-0 items-center gap-1"><input id={id} type="number" className="field w-20" min={min} max={max} step={step} value={Number.isFinite(value) ? value : ''} onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))} aria-invalid={bad} /><span className="w-14 text-xs text-muted">{unit}</span></div>
      </div>
      {bad ? <p role="alert" className="mt-1 text-xs text-loss">Enter a value from {min} to {max}.</p> : <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function fmt(v: number | null, unit: string): string {
  if (v === null || !Number.isFinite(v)) return 'not available';
  if (unit === 'US$') { const a = Math.abs(v); return `${v < 0 ? '−' : ''}$${a >= 1e12 ? (a / 1e12).toFixed(2) + ' trillion' : a >= 1e9 ? (a / 1e9).toFixed(1) + ' billion' : a >= 1e6 ? (a / 1e6).toFixed(1) + ' million' : Math.round(a).toLocaleString('en-US')}`; }
  return `${v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: unit === 'index' ? 0 : 2 })}`;
}
const delta = (r: Row) => (r.before === null || r.after === null ? null : r.after - r.before);

function ResultTable({ rows }: { rows: Row[] }) {
  return (
    <div className="overflow-x-auto"><table className="w-full"><caption className="sr-only">Baseline compared with scenario</caption>
      <thead><tr><th className="th">Measure</th><th className="th">Unit</th><th className="th text-right">Baseline</th><th className="th text-right">Scenario</th><th className="th text-right">Change</th><th className="th">Type</th></tr></thead>
      <tbody>{rows.map((r) => { const d = delta(r); return (
        <tr key={r.key}><td className="td">{r.label}{r.note && <span className="block text-xs text-muted">{r.note}</span>}</td><td className="td text-xs text-muted">{r.unit}</td>
          <td className="td text-right">{fmt(r.before, r.unit)}</td><td className="td text-right font-semibold">{fmt(r.after, r.unit)}</td><td className="td text-right">{d === null ? '–' : fmt(d, r.unit)}</td><td className="td"><Badge o={r.origin} /></td></tr>); })}</tbody></table></div>
  );
}

function BeforeAfter({ rows, unit, title }: { rows: Row[]; unit: 'US$' | 'other'; title: string }) {
  const data = rows.filter((r) => r.before !== null && r.after !== null).map((r) => ({ name: r.label.length > 34 ? r.label.slice(0, 32) + '…' : r.label, Baseline: unit === 'US$' ? r.before! / 1e9 : r.before!, Scenario: unit === 'US$' ? r.after! / 1e9 : r.after! }));
  if (!data.length) return null;
  return (
    <div><h3 className="text-sm font-semibold">{title}</h3>
      <div role="img" aria-label={`${title}: baseline versus scenario`} style={{ height: 60 + data.length * 56 }}>
        <ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 4 }}>
          <CartesianGrid stroke="#1b2a47" horizontal={false} /><XAxis type="number" tick={{ fontSize: 12, fill: '#a0adc6' }} />
          <YAxis type="category" dataKey="name" width={190} tick={{ fontSize: 11, fill: '#e8edf7' }} tickLine={false} />
          <Tooltip formatter={(v: number) => (unit === 'US$' ? `$${v.toFixed(1)} billion` : v.toFixed(2))} contentStyle={TIP} />
          <Legend wrapperStyle={{ fontSize: 13 }} /><Bar dataKey="Baseline" fill="#5f7299" isAnimationActive={!reducedMotion()} animationDuration={700} /><Bar dataKey="Scenario" fill={PALETTE[0]} isAnimationActive={!reducedMotion()} animationDuration={700} />
        </BarChart></ResponsiveContainer></div></div>
  );
}

export function resultCsv(res: Result, b: Baseline): string {
  const head: (string | number | null)[][] = [
    ['MacroVista scenario output. A simplified model calculation using the stated assumptions. It is not a forecast.'],
    ['scenario', res.title], ['country', b.name], ['baseline_trade_year', b.year], [], ['assumption', 'value', 'type'],
    ...res.assumptions.map((a) => [a.label, a.value, a.origin]), [],
    ['measure', 'unit', 'type', 'baseline', 'scenario', 'change'],
    ...res.rows.map((r) => [r.label, r.unit, r.origin, r.before, r.after, delta(r)]), [], ['formula'], ...res.formulas.map((f) => [f]),
    [], ['warning'], ...res.warnings.map((w) => [w]),
    [], ['sources: World Bank WDI (indicators) and World Bank WITS / UN Comtrade (trade). See the Data sources page.'],
  ];
  return toCsv(head);
}

export function ScenarioPage() {
  const [sp, setSp] = useSearchParams();
  const tab = (TABS.find((t) => t[0] === sp.get('s'))?.[0] ?? 'oil') as Tab;
  const iso = (sp.get('c') ?? 'IND').toUpperCase();
  const set = (o: Record<string, string>) => { const n = new URLSearchParams(sp); for (const [k, v] of Object.entries(o)) v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }); };
  const countries = useCountries(); const idx = useTradeIndex(); const t = useTrade(/^[A-Z]{3}$/.test(iso) ? iso : null);
  const ser = useSeriesMany(SERIES);
  const [oil, setOil] = useState(OIL_DEFAULTS); const [fx, setFx] = useState(FX_DEFAULTS); const [rt, setRt] = useState(RATE_DEFAULTS);
  const [rc, setRc] = useState(RECESSION_DEFAULTS); const [useHist, setUseHist] = useState(true); const [rcRegion, setRcRegion] = useState(''); const [rcRegionShock, setRcRegionShock] = useState(-6);
  const [dsp, setDsp] = useState({ ...DISRUPT_DEFAULTS, partner: '' });

  const cs = countries.data ?? [];
  const names = useMemo(() => ({ ...(idx.data?.partnerNames ?? {}), ...Object.fromEntries(cs.map((c) => [c.iso3, c.name])) }), [idx.data, cs]);
  const regionOf = (i: string) => cs.find((c) => c.iso3 === i)?.region ?? '';
  const available = cs.filter((c) => !c.aggregate && idx.data?.reporters[c.iso3]?.available);
  const f = t.data;
  const baseline = useMemo(() => (f && ser.data ? buildBaseline(iso, names[iso] ?? iso, f, Object.fromEntries(SERIES.map((s) => [s, ser.data![s][iso]]))) : null), [f, ser.data, iso, names]);
  const hist = useMemo(() => (ser.data ? olsBeta(ser.data.growth[iso], ser.data.growth['WLD']) : null), [ser.data, iso]);
  const topPartners = useMemo(() => (f ? [...(partnerBreakdown(f, 'M', f.latestYear)?.rows ?? []).slice(0, 8), ...(partnerBreakdown(f, 'X', f.latestYear)?.rows ?? []).slice(0, 8)].map((r) => r.iso3).filter((v, i, a) => a.indexOf(v) === i) : []), [f]);
  const partner = dsp.partner && topPartners.includes(dsp.partner) ? dsp.partner : topPartners[0] ?? '';
  const exposures = useMemo(() => (f ? regionExposure(f, regionOf) : []), [f, cs]); // eslint-disable-line react-hooks/exhaustive-deps

  const result: Result | null = useMemo(() => {
    if (!baseline || !f) return null;
    if (tab === 'oil') return within(oil.priceChangePct, RANGE.o1) && within(oil.passThrough, RANGE.o2) && within(oil.importDemandElasticity, RANGE.o3) ? oilShock(baseline, oil) : null;
    if (tab === 'fx') return within(fx.depreciationPct, RANGE.f1) && within(fx.passThrough, RANGE.f2) && within(fx.exportElasticity, RANGE.f3) && within(fx.importElasticity, RANGE.f4) && within(fx.fxDebtShare, RANGE.f5) ? currencyDepreciation(baseline, fx) : null;
    if (tab === 'rates') return within(rt.changePp, RANGE.r1) && within(rt.repricingShare, RANGE.r2) && within(rt.growthSensitivity, RANGE.r3) && within(rt.years, RANGE.r4) ? interestRates(baseline, rt) : null;
    if (tab === 'recession') {
      const p = { ...rc, beta: useHist && hist ? hist.beta : rc.beta, regionShocks: rcRegion ? Object.fromEntries(exposures.map((e) => [e.region, e.region === rcRegion ? rcRegionShock : 0])) : undefined };
      const okR = within(rc.worldGrowthShockPp, RANGE.c1) && (useHist && hist ? true : within(rc.beta, RANGE.c2)) && within(rc.tradeElasticity, RANGE.c3) && within(rc.commodityElasticity, RANGE.c4) && within(rc.okun, RANGE.c5) && (!rcRegion || within(rcRegionShock, RANGE.c7));
      return okR ? globalRecession(baseline, f, regionOf, p, hist) : null;
    }
    return partner && within(dsp.lossPct, RANGE.d2) && within(dsp.substitutionShare, RANGE.d3) && within(dsp.pricePremiumPct, RANGE.d4) && within(dsp.redirectShare, RANGE.d5) ? tradeDisruption(baseline, f, { ...dsp, partner }, (i) => names[i] ?? i) : null;
  }, [baseline, f, tab, oil, fx, rt, rc, useHist, hist, rcRegion, rcRegionShock, dsp, partner, names, exposures]); // eslint-disable-line react-hooks/exhaustive-deps

  if (countries.error || idx.error || ser.error) return <Loading error={countries.error ?? idx.error ?? ser.error} what="scenario data" />;
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Scenario engine</h1>
        <p className="prose-note mt-1">Change an assumption and see the first-round arithmetic on real baseline data. Each result shows its formula.</p>
      </header>
      <div role="note" className="rounded border border-amber/60 bg-amber/10 px-4 py-3 text-sm"><b>These are simplified model calculations, not forecasts.</b> They hold everything else constant and leave out policy responses, feedback effects and timing. They use your assumptions, which are uncertain. Published forecasts from institutions such as the IMF are separate and are not shown here.</div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted"><span>Labels:</span><span className="flex items-center gap-1"><Badge o="observation" /> published figure</span><span className="flex items-center gap-1"><Badge o="assumption" /> set by you or a labelled default</span><span className="flex items-center gap-1"><Badge o="model" /> calculated here</span></div>

      <div role="tablist" aria-label="Scenarios" className="flex flex-wrap gap-2">
        {TABS.map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={tab === k} className={tab === k ? 'btn' : 'btn-quiet'} onClick={() => set({ s: k })}>{l}</button>)}
      </div>
      {iso && <ModuleLinks iso={iso} name={names[iso] ?? iso} skip="scenarios" />}
      <AskAnalyst label="Explain these results with the AI analyst" suggestions={['Explain these results in plain language.', 'Which results are observations and which are model outputs?', 'What are the main limitations of this scenario?']} topic={(() => {
        if (!result) return null;
        const P = tab === 'oil' ? oil : tab === 'fx' ? fx : tab === 'rates' ? rt : tab === 'recession' ? { ...rc, useHistoricalBeta: useHist } : { ...dsp, partner };
        if (tab === 'recession' && rcRegion) return null;   // the analyst endpoint rebuilds the scenario from these inputs and does not support regional shocks
        return { type: 'scenario' as const, scenario: tab, iso3: iso, params: P as unknown as Record<string, number | string | boolean> };
      })()} />
      {tab === 'recession' && rcRegion && <p className="text-xs text-muted">AI explanations are not available for scenarios with a regional shock.</p>}

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <Panel title="Assumptions">
          <div className="mb-2"><label className="block text-xs font-medium text-muted" htmlFor="sc">Country</label>
            <select id="sc" className="field w-full" value={iso} onChange={(e) => set({ c: e.target.value })}>{!available.length && <option value={iso}>{iso}</option>}{available.map((c) => <option key={c.iso3} value={c.iso3}>{c.name}</option>)}</select></div>
          {tab === 'oil' && <>
            <Param id="o1" label="Oil price change" unit="%" min={RANGE.o1[0]} max={RANGE.o1[1]} step={5} value={oil.priceChangePct} onChange={(v) => setOil({ ...oil, priceChangePct: v })} hint="Applied to the whole fuels group: crude, refined products, gas and coal." />
            <Param id="o2" label="Pass-through to consumer prices" unit="share" min={RANGE.o2[0]} max={RANGE.o2[1]} step={0.05} value={oil.passThrough} onChange={(v) => setOil({ ...oil, passThrough: v })} hint="Share of the extra import bill that ends up in consumer prices. Highly uncertain; depends on subsidies and taxes." />
            <Param id="o3" label="Import demand response" unit="elasticity" min={RANGE.o3[0]} max={RANGE.o3[1]} step={0.05} value={oil.importDemandElasticity} onChange={(v) => setOil({ ...oil, importDemandElasticity: v })} hint="0 keeps quantities fixed (a first-round effect). Higher values let buyers cut volumes as the price rises." />
          </>}
          {tab === 'fx' && <>
            <Param id="f1" label="Depreciation against the US$" unit="%" min={RANGE.f1[0]} max={RANGE.f1[1]} step={1} value={fx.depreciationPct} onChange={(v) => setFx({ ...fx, depreciationPct: v })} hint="Fall in the currency’s US$ value." />
            <Param id="f2" label="Price pass-through" unit="share" min={RANGE.f2[0]} max={RANGE.f2[1]} step={0.05} value={fx.passThrough} onChange={(v) => setFx({ ...fx, passThrough: v })} hint="Share of higher import prices reaching consumer prices." />
            <Param id="f3" label="Export volume elasticity" unit="elasticity" min={RANGE.f3[0]} max={RANGE.f3[1]} step={0.05} value={fx.exportElasticity} onChange={(v) => setFx({ ...fx, exportElasticity: v })} hint="Export volume rise per 1% real depreciation. Often small in the short run." />
            <Param id="f4" label="Import volume elasticity" unit="elasticity" min={RANGE.f4[0]} max={RANGE.f4[1]} step={0.05} value={fx.importElasticity} onChange={(v) => setFx({ ...fx, importElasticity: v })} hint="Import volume fall per 1% real depreciation." />
            <Param id="f5" label="External debt in foreign currency" unit="share" min={RANGE.f5[0]} max={RANGE.f5[1]} step={0.05} value={fx.fxDebtShare} onChange={(v) => setFx({ ...fx, fxDebtShare: v })} hint="1 is an upper bound: all external debt owed in foreign currency, unhedged." />
          </>}
          {tab === 'rates' && <>
            <Param id="r1" label="Interest-rate change" unit="pp" min={RANGE.r1[0]} max={RANGE.r1[1]} step={0.25} value={rt.changePp} onChange={(v) => setRt({ ...rt, changePp: v })} hint="Percentage points added to rates, with inflation held constant." />
            <Param id="r2" label="Government debt repricing within a year" unit="share" min={RANGE.r2[0]} max={RANGE.r2[1]} step={0.05} value={rt.repricingShare} onChange={(v) => setRt({ ...rt, repricingShare: v })} hint="Short-dated and floating debt reprices quickly; long fixed-rate debt does not." />
            <Param id="r3" label="Growth sensitivity" unit="pp per pp" min={RANGE.r3[0]} max={RANGE.r3[1]} step={0.05} value={rt.growthSensitivity} onChange={(v) => setRt({ ...rt, growthSensitivity: v })} hint="Percentage points of growth lost per point of rate rise. Very uncertain." />
            <Param id="r4" label="Horizon" unit="years" min={RANGE.r4[0]} max={RANGE.r4[1]} step={1} value={rt.years} onChange={(v) => setRt({ ...rt, years: v })} hint="How long the rate change is assumed to last." />
          </>}
          {tab === 'recession' && <>
            <Param id="c1" label="World growth shock" unit="pp" min={RANGE.c1[0]} max={RANGE.c1[1]} step={0.5} value={rc.worldGrowthShockPp} onChange={(v) => setRc({ ...rc, worldGrowthShockPp: v })} hint="Growth below baseline, in percentage points." />
            <div className="border-b border-rule py-3 text-sm"><label className="flex items-start gap-2"><input type="checkbox" checked={useHist} onChange={(e) => setUseHist(e.target.checked)} disabled={!hist} className="mt-1" /><span>Use this country’s historical sensitivity to world growth{hist ? <span className="block text-xs text-muted">β = {hist.beta.toFixed(2)}, R² = {hist.r2.toFixed(2)}, {hist.from}–{hist.to} (n = {hist.n}). <Badge o="observation" /> calculated from published growth data.</span> : <span className="block text-xs text-muted">Not enough overlapping years of data.</span>}</span></label></div>
            {!(useHist && hist) && <Param id="c2" label="Country sensitivity β" unit="ratio" min={RANGE.c2[0]} max={RANGE.c2[1]} step={0.1} value={rc.beta} onChange={(v) => setRc({ ...rc, beta: v })} hint="Country growth change per 1 point of world growth change." />}
            <Param id="c3" label="Trade elasticity" unit="ratio" min={RANGE.c3[0]} max={RANGE.c3[1]} step={0.1} value={rc.tradeElasticity} onChange={(v) => setRc({ ...rc, tradeElasticity: v })} hint="Trade volume change per 1 point of growth change." />
            <Param id="c4" label="Commodity elasticity" unit="ratio" min={RANGE.c4[0]} max={RANGE.c4[1]} step={0.1} value={rc.commodityElasticity} onChange={(v) => setRc({ ...rc, commodityElasticity: v })} hint="Same for fuel, mineral and metal exports." />
            <Param id="c5" label="Okun coefficient" unit="pp per pp" min={RANGE.c5[0]} max={RANGE.c5[1]} step={0.05} value={rc.okun} onChange={(v) => setRc({ ...rc, okun: v })} hint="Unemployment rise per point of growth lost." />
            <div className="py-3 text-sm"><label htmlFor="c6" className="block font-medium">Concentrate the shock in one region</label>
              <select id="c6" className="field mt-1 w-full" value={rcRegion} onChange={(e) => setRcRegion(e.target.value)}><option value="">No — world shock applies to all partners</option>{exposures.map((e) => <option key={e.region} value={e.region}>{e.region} ({(e.share * 100).toFixed(0)}% of exports)</option>)}</select>
              {rcRegion && <Param id="c7" label={`Growth shock in ${rcRegion}`} unit="pp" min={RANGE.c7[0]} max={RANGE.c7[1]} step={0.5} value={rcRegionShock} onChange={setRcRegionShock} hint="Other regions are assumed unaffected." />}</div>
          </>}
          {tab === 'disruption' && <>
            <div className="border-b border-rule py-3"><label htmlFor="d0" className="block text-sm font-medium">Trading partner</label>
              <select id="d0" className="field mt-1 w-full" value={partner} onChange={(e) => setDsp({ ...dsp, partner: e.target.value })}>{topPartners.map((p) => <option key={p} value={p}>{names[p] ?? p}</option>)}</select></div>
            <div className="border-b border-rule py-3"><label htmlFor="d1" className="block text-sm font-medium">Flows affected</label>
              <select id="d1" className="field mt-1 w-full" value={dsp.flows} onChange={(e) => setDsp({ ...dsp, flows: e.target.value as 'imports' | 'exports' | 'both' })}><option value="both">Imports and exports</option><option value="imports">Imports from the partner</option><option value="exports">Exports to the partner</option></select></div>
            <Param id="d2" label="Share of trade lost" unit="%" min={RANGE.d2[0]} max={RANGE.d2[1]} step={5} value={dsp.lossPct} onChange={(v) => setDsp({ ...dsp, lossPct: v })} hint="100 is a full embargo." />
            <Param id="d3" label="Lost imports replaced by other suppliers" unit="share" min={RANGE.d3[0]} max={RANGE.d3[1]} step={0.05} value={dsp.substitutionShare} onChange={(v) => setDsp({ ...dsp, substitutionShare: v })} hint="Not known from this dataset: supplier capacity and product-level substitutability are your assumption." />
            <Param id="d4" label="Price premium on replacements" unit="%" min={RANGE.d4[0]} max={RANGE.d4[1]} step={5} value={dsp.pricePremiumPct} onChange={(v) => setDsp({ ...dsp, pricePremiumPct: v })} hint="Extra cost of buying elsewhere." />
            <Param id="d5" label="Lost exports sold elsewhere" unit="share" min={RANGE.d5[0]} max={RANGE.d5[1]} step={0.05} value={dsp.redirectShare} onChange={(v) => setDsp({ ...dsp, redirectShare: v })} hint="Share of the lost export value recovered in other markets." />
          </>}
        </Panel>

        <div className="space-y-6">
          {t.error ? <Panel><p role="alert" className="text-sm text-loss">No trade baseline is available for {names[iso] ?? iso}: {t.error}. No scenario is calculated.</p></Panel>
            : !baseline ? <Loading what="baseline data" />
            : !result ? <Panel><p role="alert" className="text-sm text-loss">One of the assumptions is outside its allowed range. Correct it to see results.</p></Panel> : (
              <>
                <Panel title={result.id === 'disruption' ? result.title : `${result.title}: ${baseline.name}`} sub={`Baseline: goods trade ${baseline.year} (WITS/UN Comtrade); other indicators from World Bank WDI, nearest year shown per row.`}
                  actions={<button type="button" className="btn-quiet" onClick={() => download(`macrovista-scenario-${tab}-${iso}.csv`, resultCsv(result, baseline))}>Download results CSV</button>}>
                  {result.warnings.length > 0 && <ul className="mb-3 space-y-1">{result.warnings.map((w) => <li key={w} role="status" className="rounded border border-amber/50 bg-amber/10 px-3 py-1.5 text-sm">{w}</li>)}</ul>}
                  <ResultTable rows={result.rows} />
                  <div className="mt-5 grid gap-6 xl:grid-cols-2">
                    <BeforeAfter rows={result.rows.filter((r) => r.unit === 'US$')} unit="US$" title="Values in US$ billion" />
                    <BeforeAfter rows={result.rows.filter((r) => r.unit !== 'US$' && r.unit !== 'index' && !(r.before === 0 && r.after === 0))} unit="other" title="Rates and ratios" />
                  </div>
                </Panel>
                <Panel title="What this means">{result.explanation.map((p) => <p key={p.slice(0, 30)} className="prose-note mb-2 last:mb-0">{p}</p>)}</Panel>
                <Panel title="Method" sub="Formulas, assumptions and what the model leaves out.">
                  <h3 className="text-sm font-semibold">Formulas</h3><ul className="prose-note mt-1 list-disc space-y-1 pl-5">{result.formulas.map((x) => <li key={x}>{x}</li>)}</ul>
                  <h3 className="mt-4 text-sm font-semibold">Assumptions in this run</h3>
                  <table className="mt-1 w-full"><tbody>{result.assumptions.map((a) => <tr key={a.label}><td className="td">{a.label}</td><td className="td">{a.value}</td><td className="td"><Badge o={a.origin} /></td></tr>)}</tbody></table>
                  <h3 className="mt-4 text-sm font-semibold">Where the numbers come from</h3>
                  <p className="prose-note mt-1">Trade values: World Bank WITS (UN Comtrade), goods only. GDP, imports and exports as % of GDP, growth, unemployment, debt, real interest rate, investment and consumption shares: World Bank WDI. Observation years can differ by row and are shown in the notes. No IMF or other published forecasts are used.</p>
                </Panel>
              </>
            )}
        </div>
      </div>
    </div>
  );
}

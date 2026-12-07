import { reducedMotion } from '../components/motion';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FORECAST_VERSION, forecastSeries, MODEL_BY_ID, SPECS, type SeriesForecast, type Target } from '../../shared/forecast';
import { buildPanel, countryProbability, evaluate, RECESSION_VERSION } from '../../shared/recession';
import { Loading, Panel } from '../components/ui';
import { TIP, useCountries, useForecastEval, useSeriesMany } from '../lib/data';

const TARGETS: { id: Target; file: string; label: string; unit: string; note: string }[] = [
  { id: 'growth', file: 'growth', label: 'GDP growth', unit: '% a year', note: 'Annual real GDP growth.' },
  { id: 'inflation', file: 'inflation', label: 'Inflation', unit: '% a year', note: 'Annual consumer-price inflation.' },
  { id: 'unemployment', file: 'unemployment', label: 'Unemployment', unit: '% of labour force', note: 'Modelled ILO estimate, annual.' },
];
const f1 = (v: number | null | undefined, d = 2) => (v === null || v === undefined || !Number.isFinite(v) ? 'n/a' : v.toFixed(d));
const KEY = 'macrovista.forecasts.v1';
interface Saved { savedAt: string; version: string; iso: string; target: Target; model: string; lastYear: number; points: { year: number; value: number; lower: number | null; upper: number | null }[] }
const readSaved = (): Saved[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Saved[]; } catch { return []; } };

export function ForecastPage() {
  const [sp, setSp] = useSearchParams(); const iso = (sp.get('c') ?? 'IND').toUpperCase(); const tid = (sp.get('t') as Target) || 'growth';
  const tgt = TARGETS.find((t) => t.id === tid) ?? TARGETS[0];
  const countries = useCountries(); const series = useSeriesMany(['growth', 'inflation', 'unemployment', 'cab']); const ev = useForecastEval();
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); n.set(k, v); setSp(n, { replace: true }); };
  const name = countries.data?.find((c) => c.iso3 === iso)?.name ?? iso;
  const refYear = ev.data?.refYear ?? 2024;
  const pooled = ev.data?.targets[tgt.id];
  const fc = useMemo(() => {
    if (!series.data) return null;
    return forecastSeries(series.data[tgt.file][iso], tgt.id, refYear, pooled ? { best: pooled.best as never, q: pooled.q } : undefined);
  }, [series.data, iso, tgt.id, refYear, pooled]);
  const [model, setModel] = useState<string | null>(null); useEffect(() => setModel(null), [iso, tgt.id]);
  const rec = useMemo(() => {
    if (!series.data || !countries.data) return null;
    const rows = buildPanel(countries.data.filter((c) => !c.aggregate).map((c) => c.iso3), series.data.growth, series.data.inflation, series.data.cab);
    const r = evaluate(rows, 2005); if (!r) return null;
    return { ev: r.ev, p: countryProbability(r.model, series.data.growth[iso], series.data.inflation[iso], series.data.cab[iso], refYear) };
  }, [series.data, countries.data, iso, refYear]);
  const [saved, setSaved] = useState<Saved[]>(readSaved);

  const ok = fc && !('refused' in fc) ? (fc as SeriesForecast) : null; const sel = ok ? (model ?? ok.selected) : null; const m = ok && sel ? ok.models.find((x) => x.id === sel) : null;
  const chart = useMemo(() => {
    if (!ok || !m) return [];
    const obs = ok.run.years.map((y, i) => ({ year: y, obs: ok.run.y[i] as number | null, fc: null as number | null, band: null as [number, number] | null }));
    const last = obs[obs.length - 1]; last.fc = last.obs;
    ok.years.forEach((y, i) => obs.push({ year: y, obs: null, fc: m.path[i], band: m.intervals[i] ? [m.intervals[i]!.lower, m.intervals[i]!.upper] : null }));
    return obs.filter((r) => r.year >= ok.lastYear - 25);
  }, [ok, m]);
  const save = () => { if (!ok || !m || !sel) return; const s: Saved = { savedAt: new Date().toISOString(), version: FORECAST_VERSION, iso, target: tgt.id, model: sel, lastYear: ok.lastYear, points: ok.years.map((y, i) => ({ year: y, value: m.path[i], lower: m.intervals[i]?.lower ?? null, upper: m.intervals[i]?.upper ?? null })) }; const all = [s, ...readSaved()].slice(0, 50); try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage unavailable */ } setSaved(all); };
  const actualFor = (s: Saved, year: number) => series.data?.[TARGETS.find((t) => t.id === s.target)!.file][s.iso]?.find((p) => p[0] === year)?.[1];

  return (
    <div className="space-y-6">
      <header className="settle">
        <h1 className="text-3xl font-semibold tracking-tight">Predictive intelligence</h1>
        <p className="prose-note mt-1 max-w-3xl">Statistical forecasts of annual indicators from their own history. Each model is tested on years it never saw before it is trusted. A forecast is a projection of past patterns, not an observation and not a scenario, and these models cannot foresee shocks.</p>
      </header>
      {(countries.error || series.error) && <Loading error={countries.error ?? series.error} what="forecast data" />}
      <Panel>
        <div className="flex flex-wrap items-end gap-4">
          <label className="text-sm">Country<br /><select className="field mt-1" value={iso} onChange={(e) => set('c', e.target.value)}>{(countries.data ?? []).filter((c) => !c.aggregate).map((c) => <option key={c.iso3} value={c.iso3}>{c.name}</option>)}</select></label>
          <div role="tablist" aria-label="Indicator to forecast" className="flex gap-1">{TARGETS.map((t) => <button key={t.id} role="tab" type="button" aria-selected={t.id === tgt.id} className={t.id === tgt.id ? 'btn' : 'btn-quiet'} onClick={() => set('t', t.id)}>{t.label}</button>)}</div>
        </div>
      </Panel>
      {!series.data ? <Loading what="series" /> : !fc ? null : 'refused' in fc ? (
        <Panel title={`No forecast for ${name}: ${tgt.label.toLowerCase()}`}><p className="text-sm">{fc.reason}</p><p className="prose-note mt-2">The platform does not fill gaps or extend short histories, so no number is shown instead. Rules: at least {SPECS[tgt.id].minObs} consecutive annual observations, ending no more than {SPECS[tgt.id].maxStaleYears} years before {refYear}.</p></Panel>
      ) : ok && m && sel ? (
        <>
          <Panel title={`${name}: ${tgt.label}, observed and forecast`} sub={`${tgt.note} Solid line: observations through ${ok.lastYear}. Dashed line: forecast from the ${MODEL_BY_ID[sel as keyof typeof MODEL_BY_ID].label} model. Shaded band: 80% statistical range.`} actions={<button type="button" className="btn-quiet" onClick={save}>Save this forecast</button>}>
            <div role="img" aria-label={`${tgt.label} for ${name}: observations to ${ok.lastYear}, forecast ${ok.years.join(', ')}`} style={{ height: 340 }}>
              <ResponsiveContainer width="100%" height="100%"><ComposedChart data={chart} margin={{ top: 8, right: 16, bottom: 4, left: 4 }}>
                <CartesianGrid stroke="#1b2a47" vertical={false} /><XAxis dataKey="year" tick={{ fontSize: 12, fill: '#a0adc6' }} tickLine={false} /><YAxis tick={{ fontSize: 12, fill: '#a0adc6' }} tickLine={false} axisLine={false} width={48} />
                <Tooltip formatter={(v: unknown, k: string) => [Array.isArray(v) ? `${f1(v[0])} to ${f1(v[1])}` : f1(v as number), k === 'obs' ? 'Observed' : k === 'fc' ? 'Forecast' : '80% range']} labelFormatter={(y) => `Year ${y}`} contentStyle={TIP} />
                <Legend formatter={(k: string) => (k === 'obs' ? 'Observed' : k === 'fc' ? 'Forecast' : '80% statistical range')} wrapperStyle={{ fontSize: 13 }} />
                <Area dataKey="band" stroke="none" fill="#f0a020" fillOpacity={0.25} isAnimationActive={!reducedMotion()} animationDuration={700} connectNulls={false} />
                <Line dataKey="obs" stroke="#38d3f5" strokeWidth={2} dot={false} isAnimationActive={!reducedMotion()} animationDuration={700} connectNulls={false} />
                <Line dataKey="fc" stroke="#f5b544" strokeWidth={2} strokeDasharray="6 4" dot={{ r: 3 }} isAnimationActive={!reducedMotion()} animationDuration={700} connectNulls={false} />
              </ComposedChart></ResponsiveContainer>
            </div>
            <table className="mt-3 w-full text-sm"><caption className="sr-only">Forecast values</caption><thead><tr className="text-left"><th>Year</th><th>Forecast</th><th>80% range</th><th>Range basis</th></tr></thead><tbody>
              {ok.years.map((y, i) => <tr key={y}><td>{y}</td><td>{f1(m.path[i])} {tgt.unit.startsWith('%') ? '%' : ''}</td><td>{m.intervals[i] ? `${f1(m.intervals[i]!.lower)} to ${f1(m.intervals[i]!.upper)}` : 'not available'}</td><td className="text-muted">{m.intervals[i] ? `${m.intervals[i]!.basis} (n=${m.intervals[i]!.n})` : 'too few past errors to state a range'}</td></tr>)}
            </tbody></table>
            <p className="prose-note mt-2">The range is built from how far past forecasts missed, so it describes typical error, not a worst or best case. It is not an optimistic or pessimistic scenario.</p>
            {ok.warnings.map((w) => <p key={w} className="mt-1 text-sm text-muted" role="note">{w}</p>)}
          </Panel>
          <Panel title="Model comparison" sub={ok.selectedBasis}>
            <div className="overflow-x-auto"><table className="w-full text-sm"><caption className="sr-only">Out-of-sample errors by model, one year ahead</caption><thead><tr className="text-left"><th>Model</th><th>This country: MAE</th><th>RMSE</th><th>MASE</th><th>Test years</th><th>All countries: MAE</th><th>RMSE</th><th>MASE</th><th>Forecast {ok.years[0]}</th></tr></thead><tbody>
              {ok.models.map((x) => { const h1 = x.byHorizon[0]; const p = pooled?.models[x.id]?.[0]; return (
                <tr key={x.id} className={x.id === ok.selected ? 'font-semibold' : ''}><td><button type="button" className="btn-quiet" onClick={() => setModel(x.id)} aria-pressed={sel === x.id}>{MODEL_BY_ID[x.id].label}</button>{x.id === ok.selected ? ' (selected)' : ''}{x.id === ok.benchmark.id ? ' (benchmark)' : ''}</td>
                  <td>{f1(h1?.mae)}</td><td>{f1(h1?.rmse)}</td><td>{f1(h1?.mase)}</td><td>{h1?.n ?? 'n/a'}</td><td>{f1(p?.mae)}</td><td>{f1(p?.rmse)}</td><td>{f1(p?.mase)}</td><td>{f1(x.path[0])}</td></tr>); })}
            </tbody></table></div>
            <p className="prose-note mt-2">Errors are measured on years each model had not seen (expanding window, one year ahead shown here; two and three years ahead are tested too). MASE below 1 means a model beat the naive last-value rule on average. MAPE is not shown: these series cross zero or sit near it, where a percentage error is undefined. Click a model name to chart it.</p>
            {ok.benchmark.beatsBenchmark === false && <p className="mt-2 text-sm font-medium">For this country the selected model did not beat the simple benchmark. Treat the forecast as a baseline, not as information.</p>}
          </Panel>
        </>
      ) : null}
      <Panel title="Contraction risk (experimental)" sub="Chance that real GDP growth is below zero next year. Not a recession call.">
        {!rec ? <Loading what="risk model" /> : (
          <>
            {rec.p ? <p className="text-lg"><strong>{name}: {(rec.p.p * 100).toFixed(0)}%</strong> estimated chance of negative growth in {rec.p.year + 1}, from {rec.p.year} data.</p> : <p className="text-sm">No estimate for {name}: one of the four inputs is missing or out of date, and none is filled in.</p>}
            <p className="prose-note mt-2">Logistic regression on {rec.ev.nTrain.toLocaleString()} country-years up to {rec.ev.split}, tested on {rec.ev.nTest.toLocaleString()} country-years after {rec.ev.split}. Inputs: {rec.ev.weights.map((w) => w.feature).join('; ')}.</p>
            <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <div><dt className="inline text-muted">Discrimination (AUC): </dt><dd className="inline">{f1(rec.ev.auc)} (0.5 is a coin flip)</dd></div>
              <div><dt className="inline text-muted">Brier score: </dt><dd className="inline">{f1(rec.ev.brier, 3)} vs {f1(rec.ev.brierBase, 3)} for always guessing the base rate</dd></div>
              <div><dt className="inline text-muted">Base rate of contraction: </dt><dd className="inline">{(rec.ev.baseRateTest * 100).toFixed(0)}% of test country-years</dd></div>
              <div><dt className="inline text-muted">At a {(rec.ev.threshold * 100).toFixed(0)}% alarm threshold: </dt><dd className="inline">false-positive rate {((rec.ev.fpr ?? 0) * 100).toFixed(0)}%, false-negative rate {((rec.ev.fnr ?? 0) * 100).toFixed(0)}%</dd></div>
            </dl>
            <p className="mt-3 text-sm font-medium">The model carries a weak signal: it misses most contractions and barely improves on the base rate. Its high probabilities were too high in the test period. Use it to compare countries roughly, not to forecast any one.</p>
            <table className="mt-2 w-full text-sm"><caption className="sr-only">Calibration: predicted versus observed frequency</caption><thead><tr className="text-left"><th>Predicted band</th><th>Country-years</th><th>Mean predicted</th><th>Observed share</th></tr></thead><tbody>{rec.ev.calibration.map((b) => <tr key={b.lo}><td>{(b.lo * 100).toFixed(0)}–{(b.hi * 100).toFixed(0)}%</td><td>{b.n}</td><td>{(b.predicted * 100).toFixed(0)}%</td><td>{(b.observed * 100).toFixed(0)}%</td></tr>)}</tbody></table>
            <p className="prose-note mt-2">Limitations: annual data; the 2009 and 2020 shocks were not foreseeable from these inputs; countries differ in ways a pooled model ignores; the target is negative annual growth, not an official recession. Model version {RECESSION_VERSION}.</p>
          </>
        )}
      </Panel>
      <Panel title="Forecast history" sub={`Saved in this browser only (no account). Version ${FORECAST_VERSION}.`}>
        {!saved.length ? <p className="text-sm text-muted">Nothing saved yet. Use “Save this forecast” above to keep one and compare it with what is later observed.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left"><th>Saved</th><th>Country</th><th>Indicator</th><th>Model</th><th>Year</th><th>Forecast</th><th>Observed since</th></tr></thead><tbody>
            {saved.flatMap((s) => s.points.map((p) => <tr key={s.savedAt + p.year}><td>{s.savedAt.slice(0, 10)}</td><td>{s.iso}</td><td>{s.target}</td><td>{MODEL_BY_ID[s.model as keyof typeof MODEL_BY_ID]?.label ?? s.model} v{s.version}</td><td>{p.year}</td><td>{f1(p.value)}</td><td>{f1(actualFor(s, p.year)) === 'n/a' ? 'not yet published' : f1(actualFor(s, p.year))}</td></tr>))}
          </tbody></table></div>
        )}
      </Panel>
    </div>
  );
}

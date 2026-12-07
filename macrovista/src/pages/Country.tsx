import { useMemo, useState } from 'react';
import { TradeProfileCard } from './Trade';
import { AskAnalyst } from '../components/Analyst';
import { InsightCards } from '../components/Insights';
import { ModuleLinks } from '../components/ModuleLinks';
import { insightsFor } from '../../shared/insights';
import { useTrade } from '../lib/trade';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { annualisedPct, fmtNumber, latest } from '../../shared/stats';
import type { Point } from '../../shared/types';
import { TimeChart } from '../components/Charts';
import { Loading, Panel, SourceLine, Stat } from '../components/ui';
import { indicatorById, indicatorUrl, indicators, useCountries, useMeta, useSeriesMany } from '../lib/data';

const KPIS = ['gdp', 'gdppc', 'growth', 'inflation', 'unemployment', 'debt', 'pop', 'cab', 'tradebal', 'fdi'];
const CHARTS = ['gdp', 'gdppc', 'growth', 'inflation', 'unemployment', 'debt', 'pop', 'cab', 'tradebal', 'fdi'];
const STRUCT = ['agri', 'industry', 'services'];
const ALL = [...new Set([...KPIS, ...STRUCT, 'exports', 'imports', 'realrate'])];

export function CountriesIndex() {
  const countries = useCountries();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const list = (countries.data ?? []).filter((c) => !c.aggregate && (c.name.toLowerCase().includes(q.toLowerCase()) || c.iso3.toLowerCase() === q.toLowerCase()));
  const byRegion = new Map<string, typeof list>();
  for (const c of list) byRegion.set(c.region, [...(byRegion.get(c.region) ?? []), c]);
  return (
    <div className="space-y-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">Country profiles</h1><p className="prose-note mt-1">One page per economy in the World Bank data: key indicators, history, economic structure and a list of what is missing.</p></header>
      <div><label htmlFor="cs" className="block text-xs font-medium text-muted">Find a country</label>
        <input id="cs" className="field w-full max-w-sm" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && list.length === 1) nav(`/country/${list[0].iso3}`); }} placeholder="Type a name" /></div>
      {countries.error && <Loading error={countries.error} what="countries" />}
      {!countries.data && !countries.error && <Loading what="countries" />}
      {[...byRegion.entries()].sort().map(([r, cs]) => (
        <section key={r}><h2 className="mb-2 text-sm font-semibold text-muted">{r}</h2>
          <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">{cs.map((c) => <li key={c.iso3}><Link className="text-cobalt-deep underline-offset-2 hover:underline" to={`/country/${c.iso3}`}>{c.name}</Link></li>)}</ul></section>
      ))}
    </div>
  );
}

function trendFacts(iso: string, s: Record<string, Record<string, Point[]>>, name: string): string[] {
  const out: string[] = [];
  const pc = s.gdppc?.[iso];
  if (pc && pc.length > 5) {
    const a = pc.find(([y]) => y >= 1990) ?? pc[0], b = pc[pc.length - 1];
    const r = annualisedPct(a[1], b[1], b[0] - a[0]);
    if (r !== null && b[0] > a[0]) out.push(`GDP per capita in ${name} went from ${fmtNumber(a[1], 'usd', 0)} in ${a[0]} to ${fmtNumber(b[1], 'usd', 0)} in ${b[0]}, a compound ${r >= 0 ? 'rise' : 'fall'} of ${Math.abs(r).toFixed(1)}% a year. This is in current US dollars, so it is not adjusted for inflation or exchange-rate changes.`);
  }
  const g = s.growth?.[iso]?.slice(-10);
  if (g && g.length >= 5) { const avg = g.reduce((t, p) => t + p[1], 0) / g.length; out.push(`Average real GDP growth over the ${g.length} most recent observed years (${g[0][0]}–${g[g.length - 1][0]}) was ${avg.toFixed(1)}% a year. Single years ranged from ${Math.min(...g.map((p) => p[1])).toFixed(1)}% to ${Math.max(...g.map((p) => p[1])).toFixed(1)}%.`); }
  const inf = s.inflation?.[iso]?.slice(-10);
  if (inf && inf.length >= 5) { const lo = inf.reduce((a, p) => (p[1] < a[1] ? p : a)), hi = inf.reduce((a, p) => (p[1] > a[1] ? p : a)); out.push(`Consumer-price inflation over ${inf[0][0]}–${inf[inf.length - 1][0]} was lowest in ${lo[0]} (${lo[1].toFixed(1)}%) and highest in ${hi[0]} (${hi[1].toFixed(1)}%).`); }
  return out;
}

export function CountryPage() {
  const { iso = '' } = useParams();
  const ISO = iso.toUpperCase();
  const countries = useCountries();
  const meta = useMeta();
  const series = useSeriesMany(ALL);
  const [chartInd, setChartInd] = useState('gdp');
  const tradeFile = useTrade(/^[A-Z]{3}$/.test(ISO) ? ISO : null);
  const c = countries.data?.find((x) => x.iso3 === ISO);
  const names = useMemo(() => ({ [ISO]: c?.name ?? ISO }), [ISO, c]);

  if (countries.error) return <Loading error={countries.error} what="countries" />;
  if (!countries.data) return <Loading what="country" />;
  if (!c || c.aggregate) return <div><h1 className="text-2xl font-semibold">Country not found</h1><p className="mt-2">There is no economy with the code “{ISO}” in the World Bank data. <Link className="text-cobalt underline" to="/countries">Browse all countries</Link>.</p></div>;

  const s = series.data;
  const pts = (id: string) => (s?.[id]?.[ISO] ?? []) as Point[];
  const ind = indicatorById(chartInd)!;
  const facts = s ? trendFacts(ISO, s, c.name) : [];
  const missing = indicators.filter((i) => ALL.includes(i.id) && s && !pts(i.id).length);
  const structYears = STRUCT.map((id) => latest(pts(id)));
  const sameYear = structYears.every((l) => l && l.year === structYears[0]!.year);

  return (
    <div className="space-y-6">
      <header className="settle">
        <p className="text-sm text-muted"><Link className="underline" to="/countries">Country profiles</Link> / {c.region}</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{c.name}</h1>
        <p className="prose-note mt-1">{c.income ? `${c.income} economy` : 'Income group not classified'} in the World Bank grouping, region: {c.region}.{c.capital ? ` Capital: ${c.capital}.` : ''} <a className="text-cobalt underline" href={`https://data.worldbank.org/country/${c.iso2}`} target="_blank" rel="noopener noreferrer">World Bank country page</a></p>
      </header>
      <ModuleLinks iso={ISO} name={c.name} skip="country" />
      <AskAnalyst topic={{ type: 'country', iso3: ISO }} suggestions={['Summarise this economy using the latest data.', 'What stands out in the recent growth and inflation figures?', 'What data is missing for this country?']} />

      <section aria-label="Key indicators" className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {KPIS.map((id) => { const d = indicatorById(id)!; const l = latest(pts(id)); return <Stat key={id} label={d.label} value={s ? (l ? fmtNumber(l.value, d.kind, d.decimals) : 'No data') : '…'} note={l ? `${l.year} · ${d.unit}` : s ? 'not in the source' : undefined} />; })}
      </section>

      <Panel title="History" sub={`${ind.label}, ${ind.unit}`} actions={<label className="text-sm">Indicator <select className="field ml-1" value={chartInd} onChange={(e) => setChartInd(e.target.value)} aria-label="Chart indicator">{CHARTS.map((i) => <option key={i} value={i}>{indicatorById(i)!.label}</option>)}</select></label>}>
        {series.error ? <Loading error={series.error} what="history" /> : !s ? <Loading what="history" /> : pts(chartInd).length
          ? <><TimeChart ind={ind} list={[{ iso3: ISO, pts: pts(chartInd) }]} names={names} from={pts(chartInd)[0][0]} to={pts(chartInd)[pts(chartInd).length - 1][0]} /><SourceLine ind={ind} meta={meta.data?.[chartInd]} iso2={c.iso2} /></>
          : <p className="text-sm">The World Bank has no {ind.label.toLowerCase()} series for {c.name}.</p>}
        <p className="mt-2 text-sm"><Link className="text-cobalt underline" to={`/explorer?i=${chartInd}&c=${ISO},${ISO === 'USA' ? 'CHN' : 'USA'}`}>Compare with another country</Link></p>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Economic structure" sub="Share of GDP produced by each sector (value added).">
          {!s ? <Loading what="structure" /> : structYears.every((l) => !l) ? <p className="text-sm">No sector breakdown in the source for {c.name}.</p> : (
            <div className="space-y-3">
              {STRUCT.map((id, i) => { const d = indicatorById(id)!; const l = structYears[i]; return (
                <div key={id}><div className="flex justify-between text-sm"><span>{d.label.split(',')[0]}</span><span className="font-semibold">{l ? `${l.value.toFixed(1)}% (${l.year})` : 'No data'}</span></div>
                  <div className="mt-1 h-2.5 rounded bg-ground"><div className="h-2.5 rounded bg-cobalt" style={{ width: `${Math.max(0, Math.min(100, l?.value ?? 0))}%` }} /></div></div>); })}
              {!sameYear && <p className="text-xs text-muted">The sectors are reported for different years, so they may not add to 100%.</p>}
              <p className="text-xs text-muted">Sources: <a className="underline" href={indicatorUrl('NV.AGR.TOTL.ZS', c.iso2)} target="_blank" rel="noopener noreferrer">NV.AGR.TOTL.ZS</a>, <a className="underline" href={indicatorUrl('NV.IND.TOTL.ZS', c.iso2)} target="_blank" rel="noopener noreferrer">NV.IND.TOTL.ZS</a>, <a className="underline" href={indicatorUrl('NV.SRV.TOTL.ZS', c.iso2)} target="_blank" rel="noopener noreferrer">NV.SRV.TOTL.ZS</a> (World Bank WDI, annual).</p>
            </div>
          )}
        </Panel>
        <Panel title="Trends in the data" sub="Calculated from the series above. They describe what happened, not why.">
          {!s ? <Loading what="trends" /> : facts.length ? <ul className="space-y-3">{facts.map((f) => <li key={f} className="prose-note">{f}</li>)}</ul> : <p className="text-sm">Not enough observations to describe a trend.</p>}
        </Panel>
      </div>

      {s && (tradeFile.data || tradeFile.error) && (
        <Panel title="Noteworthy changes" sub="Rule-based comparisons of the latest data with this country’s own earlier data. Fixed thresholds, no model, no causes.">
          <InsightCards insights={insightsFor(ISO, c.name, { series: { inflation: { [ISO]: pts('inflation') }, growth: { [ISO]: pts('growth') }, debt: { [ISO]: pts('debt') }, cab: { [ISO]: pts('cab') } } as never, trade: tradeFile.data })} empty={`No change in the data met the thresholds for ${c.name}.`} />
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Trade partners and product groups" sub="Goods only. Major industries (value added by sector) are shown in the structure panel above."><TradeProfileCard iso={c.iso3} name={c.name} /></Panel>
        <Panel title="Data availability" sub="Indicators with no observations for this country.">
          {!s ? <Loading what="availability" /> : missing.length ? <ul className="list-disc pl-5 text-sm">{missing.map((i) => <li key={i.id}>{i.label}</li>)}</ul> : <p className="text-sm">Every indicator used on this page has at least one observation for {c.name}.</p>}
        </Panel>
      </div>
    </div>
  );
}

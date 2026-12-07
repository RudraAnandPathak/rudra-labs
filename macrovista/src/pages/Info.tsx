import { Link } from 'react-router-dom';
import { Loading, Panel } from '../components/ui';
import { indicatorUrl, indicators, registry, useMeta } from '../lib/data';
import { useTradeIndex } from '../lib/trade';
import { MODULES } from '../lib/status';

export function SourcesPage() {
  const meta = useMeta();
  const trade = useTradeIndex();
  const s = registry.source;
  return (
    <div className="space-y-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">Data sources and method</h1><p className="prose-note mt-1">Everything shown comes from one source in this version: the {s.organisation}’s {s.dataset}.</p></header>
      <Panel title="How the data is handled">
        <ul className="prose-note list-disc space-y-2 pl-5">
          <li>Values are downloaded from the official World Bank API ({s.frequency.toLowerCase()} data, licence: {s.licence}) and stored as a dated snapshot with the site.</li>
          <li>Nothing is estimated, interpolated or filled in. If the source has no value for a country and year, the site shows no value.</li>
          <li>No indicator is substituted for another. Aggregated groups are excluded, except the World total, which is shown only as a reference.</li>
          <li>Numbers are stored with 8 significant digits, which is below the precision the source publishes meaningfully.</li>
          <li>Many World Bank series are themselves compiled by other bodies (IMF, ILO, national statistics offices). The “compiled from” line on each chart names them.</li>
          <li>The “Check against live World Bank API” button on the explorer asks the World Bank directly and tells you whether the latest value in this copy still matches. Results are cached for up to six hours.</li>
          <li>Annual data is revised by the source. A value here can differ from a newer release, and the “API last updated” date shows how recent this copy is.</li>
        </ul>
      </Panel>
      <Panel title="Indicators in this version" sub="Methodology text is the World Bank’s own definition, shown on the explorer page for each indicator.">
        {!meta.data ? <Loading error={meta.error} what="source metadata" /> : (
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Indicator</th><th className="th">Code</th><th className="th">Unit</th><th className="th">Coverage</th><th className="th">API last updated</th><th className="th">Downloaded</th></tr></thead>
            <tbody>{indicators.map((i) => { const m = meta.data![i.id]; return <tr key={i.id}><td className="td">{i.label}</td><td className="td"><a className="text-cobalt underline" href={indicatorUrl(i.code)} target="_blank" rel="noopener noreferrer">{i.code}</a></td><td className="td">{i.unit}</td><td className="td">{m ? `${m.countries} countries, ${m.firstYear}–${m.lastYear}` : '—'}</td><td className="td">{m?.apiLastUpdated ?? '—'}</td><td className="td">{m?.fetchedAt.slice(0, 10) ?? '—'}</td></tr>; })}</tbody></table></div>
        )}
      </Panel>
      <Panel title="Trade data" sub="Goods trade, bilateral, as reported by each country to the United Nations.">
        {!trade.data ? <Loading error={trade.error} what="trade source details" /> : (
          <div className="space-y-3">
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
              <dt className="text-muted">Organisation</dt><dd>{trade.data.source.organisation}</dd>
              <dt className="text-muted">Dataset</dt><dd>{trade.data.source.dataset}</dd>
              <dt className="text-muted">Source URL</dt><dd><a className="text-cobalt underline" href={trade.data.source.url} target="_blank" rel="noopener noreferrer">{trade.data.source.url}</a></dd>
              <dt className="text-muted">Unit</dt><dd>{trade.data.source.unit}</dd>
              <dt className="text-muted">Coverage</dt><dd>{trade.data.source.coverage}</dd>
              <dt className="text-muted">Products</dt><dd>{trade.data.source.productClassification}</dd>
              <dt className="text-muted">Reporters with data</dt><dd>{Object.values(trade.data.reporters).filter((r) => r.available).length} of {Object.keys(trade.data.reporters).length}; the rest have no trade record in WITS and are shown as having none</dd>
              <dt className="text-muted">Partner detail years</dt><dd>{trade.data.partnerYears.join(', ')} and each country’s latest year</dd>
              <dt className="text-muted">API response prepared</dt><dd>{trade.data.prepared?.slice(0, 10) ?? 'n/a'}; downloaded {trade.data.fetchedAt.slice(0, 10)}</dd>
            </dl>
            <ul className="prose-note list-disc space-y-1 pl-5">
              <li>Bilateral values are what the reporting country records. The partner’s own records of the same trade differ (valuation, timing, re-exports), and the site shows both where available.</li>
              <li>Only country partners are kept. Regional aggregates are dropped to avoid double counting; the part of a country’s total not attributed to a country is shown as “other, unspecified”.</li>
              <li>Values are in US dollars at current prices, so they move with prices and exchange rates. They are not inflation-adjusted.</li>
              <li>A few countries report product or partner sums slightly above their world total (up to about 13% in the Dominican Republic); these are shown as published.</li>
              <li>UN Comtrade’s own API was reachable but returned partial results under its free preview limits, so it is not used. No API key is needed for WITS.</li>
            </ul>
          </div>
        )}
      </Panel>
      <Panel title="Known limitations"><ul className="prose-note list-disc space-y-2 pl-5">
        <li>Latest years differ between countries. Charts label the year; rankings use one common year.</li>
        <li>Government debt covers central governments only and has about 109 countries.</li>
        <li>GDP in current US dollars moves with exchange rates and prices; compare growth rates for real change.</li>
        <li>Modelled estimates (such as unemployment) can differ from national statistics.</li>
        <li>Data not yet included: services trade, product-level (HS 4- or 6-digit) trade, IMF forecasts, OECD, FRED, food/energy/core inflation, foreign-exchange reserves.</li>
      </ul></Panel>
    </div>
  );
}

export function StatusPage() {
  const label = { built: 'Built and tested', partial: 'Partly built', 'not-built': 'Not built yet' } as const;
  const tone = { built: 'bg-gain/10 text-gain', partial: 'bg-amber/10 text-amber', 'not-built': 'bg-ground text-muted' } as const;
  return (
    <div className="space-y-6">
      <header><h1 className="text-3xl font-semibold tracking-tight">Build status</h1><p className="prose-note mt-1">MacroVista is built in waves. This page says what exists today and what does not.</p></header>
      <Panel><div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Module</th><th className="th">Wave</th><th className="th">State</th><th className="th">Notes</th></tr></thead>
        <tbody>{MODULES.map((m) => <tr key={m.name}><td className="td font-medium">{m.name}</td><td className="td">{m.wave}</td><td className="td"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone[m.state]}`}>{label[m.state]}</span></td><td className="td text-muted">{m.note}</td></tr>)}</tbody></table></div></Panel>
    </div>
  );
}

export function NotFound() { return <div><h1 className="text-2xl font-semibold">Page not found</h1><p className="mt-2"><Link className="text-cobalt underline" to="/">Back to the overview</Link></p></div>; }

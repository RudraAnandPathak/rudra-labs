import { useMemo, useState } from 'react';
import { useFiles } from '../lib/data';
import { breachesByCountry, breachesByYear, eventsByCountry, SIZE_BAND_TEXT, sizeBand, topDataClasses } from '../lib/stats';
import { fmtCompact, fmtDate, fmtInt, shortMonth } from '../lib/format';
import { Disclosure, Empty, ErrorState, ExtLink, Loading, Notice, PageHeader, Pagination, Panel, SearchInput, Select, SourceNote, Stat, Tabs } from '../components/ui';
import { Columns, COLORS, HBars, Trend } from '../components/Charts';
import WorldMap from '../components/WorldMap';
import { ConfidenceBadge, VerificationBadge } from '../components/Badges';
import { paginate } from '../lib/vulnData';
import { clipText } from '../lib/text';

type Layer = 'events' | 'breaches';
type Tab = 'breaches' | 'events';

export default function Threats() {
  const { data, loading, error, reload } = useFiles('incidents', 'trends', 'kev', 'manifest');
  const [layer, setLayer] = useState<Layer>('events');
  const [sel, setSel] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>('breaches');
  const [q, setQ] = useState('');
  const [cls, setCls] = useState('');
  const [band, setBand] = useState('');
  const [year, setYear] = useState('');
  const [sort, setSort] = useState('date');
  const [page, setPage] = useState(1);

  const view = useMemo(() => {
    if (!data) return null;
    const { incidents } = data;
    const ev = eventsByCountry(incidents.events.items);
    const br = breachesByCountry(incidents.hibp.items);
    return { ev, br, years: breachesByYear(incidents.hibp.items), classes: topDataClasses(incidents.hibp.items, 12) };
  }, [data]);

  const breachRows = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    let rows = data.incidents.hibp.items.filter((b) => {
      if (needle && !`${b.name} ${b.domain ?? ''} ${b.description}`.toLowerCase().includes(needle)) return false;
      if (cls && !b.dataClasses.includes(cls)) return false;
      if (band && sizeBand(b.accounts) !== band) return false;
      if (year && !(b.breachDate ?? '').startsWith(year)) return false;
      if (sel != null && layer === 'breaches' && b.country?.iso !== sel) return false;
      return true;
    });
    rows = [...rows].sort((a, b) => sort === 'size' ? b.accounts - a.accounts : (b.breachDate ?? '').localeCompare(a.breachDate ?? ''));
    return rows;
  }, [data, q, cls, band, year, sort, sel, layer]);

  const eventRows = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return [...data.incidents.events.items]
      .filter((e) => (!needle || `${e.name} ${e.description}`.toLowerCase().includes(needle)) && (!year || e.date.startsWith(year)) && (sel == null || layer !== 'events' || e.countries.some((c) => c.iso === sel)))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data, q, year, sel, layer]);

  if (loading) return <Loading label="Loading incident datasets" />;
  if (error || !data || !view) return <ErrorState message={error ?? 'No data'} onRetry={reload} />;
  const { incidents, trends, kev } = data;
  const size = 15;
  const list: unknown[] = tab === 'breaches' ? breachRows : eventRows;
  const pg = paginate(list, page, size);
  const reset = () => setPage(1);
  const mapData = layer === 'events' ? view.ev : view.br;
  const selName = sel != null ? mapData.rows.find((r) => r.iso === sel)?.name : null;

  const totalAccounts = incidents.hibp.items.reduce((s, b) => s + b.accounts, 0);
  const nvd = trends.nvdMonthly.filter((m) => m.total != null).map((m) => ({ month: shortMonth(m.month), total: m.total, critical: m.critical ?? 0, high: m.high ?? 0 }));
  const kevM = trends.kevMonthly.slice(-36).map((m) => ({ month: shortMonth(m.month), added: m.added - m.ransomware, ransomware: m.ransomware }));
  const years = Array.from(new Set(incidents.hibp.items.map((b) => (b.breachDate ?? '').slice(0, 4)).filter(Boolean))).sort().reverse();

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Module 01" title="Global threat intelligence">
        Publicly reported breaches and incidents, plus trends in vulnerability disclosure and exploitation. Every figure is drawn from a named public dataset, and the limits of each are stated beside it.
      </PageHeader>

      <Notice tone="info" title="Read these numbers as public records, not a census">
        Nobody holds a complete list of cyber incidents. These datasets show what was publicly reported or recorded, so they over-represent large, English-language and consumer-facing events. Do not read a quiet country on the map as a safe one.
      </Notice>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Key figures">
        <Stat label="Breaches in HIBP" value={fmtInt(incidents.hibp.count)} tone="amber" sub={`${fmtCompact(totalAccounts)} accounts`} />
        <Stat label="Notable incidents (Wikidata)" value={fmtInt(incidents.events.count)} tone="bl" sub={`${view.ev.withCountry} have a country recorded`} />
        <Stat label="CISA KEV entries" value={fmtInt(kev.count)} tone="rd" sub={`${fmtInt(trends.kevRansomwareCount)} used by ransomware`} />
        <Stat label="Latest NVD month" value={fmtInt(nvd[nvd.length - 2]?.total)} tone="cy" sub="CVEs published, last full month" />
      </section>

      <Panel title="Where incidents are recorded" sub="Darker means more recorded entries. Countries with none recorded are left dark; that is a gap in the data, not a finding."
        right={<Tabs label="Map layer" value={layer} onChange={(v) => { setLayer(v); setSel(null); reset(); }} tabs={[{ id: 'events', label: 'Notable incidents' }, { id: 'breaches', label: 'Data breaches' }]} />}>
        <WorldMap counts={mapData.rows} label={layer === 'events' ? 'Notable incidents by country' : 'Data breaches by country'} unit={layer === 'events' ? 'incident' : 'breach'} selected={sel} onSelect={(i) => { setSel(i); reset(); }} />
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 text-[13px] leading-6 text-ink-mute">
            {layer === 'events'
              ? <>Only {view.ev.withCountry} of {view.ev.total} Wikidata incidents carry a country, so this layer is thin. Click a country to filter the table below.</>
              : <>Country for a breach is <b className="text-soft">estimated</b> from the top-level domain of the breached site (for example .de or .in). Generic domains (.com, .org, .net, .io and similar) cannot be placed, so {view.br.withCountry} of {view.br.total} breaches appear here. Click a country to filter the table.</>}
            {selName && <p className="mt-2 text-cy-soft">Filtering to {selName}. <button className="link" onClick={() => { setSel(null); reset(); }}>Clear</button></p>}
          </div>
          <ol className="text-sm">
            {mapData.rows.slice(0, 6).map((r) => (
              <li key={r.iso} className="flex justify-between border-b border-ink-line/60 py-1 last:border-0">
                <button className="link text-left" onClick={() => { setSel(r.iso); reset(); }}>{r.name}</button><span className="font-mono text-ink-mute">{r.count}</span>
              </li>
            ))}
          </ol>
        </div>
        <SourceNote source={layer === 'events' ? 'Wikidata (CC0)' : 'Have I Been Pwned (CC BY 4.0)'} url={layer === 'events' ? incidents.events.licenseUrl : incidents.hibp.licenseUrl} retrieved={data.manifest.retrieved} />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Breaches per year" sub="Breaches added to HIBP, by the year the breach happened.">
          <Columns data={view.years as unknown as Record<string, unknown>[]} x="year" series={[{ key: 'breaches', name: 'Breaches', color: COLORS.cy }]} height={250} />
          <SourceNote source="Have I Been Pwned" url="https://haveibeenpwned.com/PwnedWebsites" note="Counts reflect what HIBP has loaded, which depends on what was leaked publicly." />
        </Panel>
        <Panel title="Accounts exposed per year" sub="Sum of accounts in those breaches. A few very large breaches dominate.">
          <Columns data={view.years.map((y) => ({ ...y, millions: Math.round(y.accounts / 1e5) / 10 }))} x="year" series={[{ key: 'millions', name: 'Accounts (millions)', color: COLORS.amber }]} height={250} fmt={(n) => `${n} M`} />
          <SourceNote source="Have I Been Pwned" url="https://haveibeenpwned.com/PwnedWebsites" />
        </Panel>
        <Panel title="What data was taken" sub="Most common data types across breaches. Passwords and emails lead, so password reuse is the habit that matters." className="lg:col-span-2">
          <HBars data={view.classes} color={COLORS.vio} height={330} onPick={(n) => { setTab('breaches'); setCls(n); reset(); }} />
          <p className="mt-2 text-xs text-ink-mute">Select a bar to filter the breach table below.</p>
        </Panel>
        <Panel title="New CVEs published each month" sub="All CVEs published in the NVD, with the CRITICAL and HIGH counts that carry a CVSS v3.x score." className="lg:col-span-2">
          <Trend data={nvd} x="month" height={280} series={[{ key: 'total', name: 'All CVEs', color: COLORS.cy }, { key: 'high', name: 'High (v3.x)', color: COLORS.amber }, { key: 'critical', name: 'Critical (v3.x)', color: COLORS.rd }]} fmt={fmtInt} />
          <p className="mt-2 text-xs leading-5 text-ink-mute">{trends.notes.nvdMonthly} The last point is a month in progress.</p>
          <SourceNote source="NIST NVD API 2.0 (totalResults per publication month)" url="https://nvd.nist.gov/developers/vulnerabilities" retrieved={nvd.length ? data.manifest.retrieved : undefined} />
        </Panel>
        <Panel title="Vulnerabilities added to CISA KEV per month" sub="Known exploited in the wild. Last 36 months." className="lg:col-span-2">
          <Columns stacked data={kevM} x="month" height={250} series={[{ key: 'added', name: 'Added', color: COLORS.rd }, { key: 'ransomware', name: 'Known ransomware use', color: COLORS.vio }]} />
          <p className="mt-2 text-xs leading-5 text-ink-mute">The ransomware flag is set by CISA when it learns of use and can be updated later, so recent months are likely to be under-counted. {trends.notes.kevMonthly}</p>
          <SourceNote source="CISA Known Exploited Vulnerabilities Catalog" url={kev.catalogUrl} retrieved={kev.items[0]?.retrieved} />
        </Panel>
        <Panel title="KEV: most affected vendors">
          <HBars data={trends.kevTopVendors.slice(0, 10).map((v) => ({ name: v.vendor, count: v.count }))} color={COLORS.rd} height={300} />
        </Panel>
        <Panel title="KEV: most common weakness types" sub="CWE classes behind exploited vulnerabilities.">
          <HBars data={trends.kevTopCwes.slice(0, 10).map((v) => ({ name: v.cwe, count: v.count }))} color={COLORS.bl} height={300} />
        </Panel>
      </div>

      <Panel title="Severity and size of recorded breaches" sub="HIBP does not publish a severity score. These bands are a plain size classification by accounts exposed, which is a different thing from impact.">
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(['Massive', 'Very large', 'Large', 'Moderate'] as const).map((b) => {
            const n = incidents.hibp.items.filter((x) => sizeBand(x.accounts) === b).length;
            return (<div key={b} className="rounded-lg border border-ink-line bg-ink-900/60 p-3"><dt className="label">{b}</dt><dd className="mt-1 text-2xl font-semibold text-white">{n}</dd><dd className="mt-1 text-xs text-ink-mute">{SIZE_BAND_TEXT[b]}</dd></div>);
          })}
        </dl>
      </Panel>

      <section aria-labelledby="records">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 id="records" className="text-xl font-semibold">Incident records</h2>
          <Tabs label="Record type" value={tab} onChange={(v) => { setTab(v); reset(); }} tabs={[{ id: 'breaches', label: `Data breaches (${breachRows.length})` }, { id: 'events', label: `Notable incidents (${eventRows.length})` }]} />
        </div>
        <div className="panel panel-pad mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <SearchInput label="Search" value={q} onChange={(v) => { setQ(v); reset(); }} placeholder="Name, domain or keyword" />
          <Select label="Year" value={year} onChange={(v) => { setYear(v); reset(); }} options={[{ value: '', label: 'Any year' }, ...years.map((y) => ({ value: y, label: y }))]} />
          {tab === 'breaches' && <>
            <Select label="Data type" value={cls} onChange={(v) => { setCls(v); reset(); }} options={[{ value: '', label: 'Any data type' }, ...topDataClasses(incidents.hibp.items, 40).map((c) => ({ value: c.name, label: `${c.name} (${c.count})` }))]} />
            <Select label="Size" value={band} onChange={(v) => { setBand(v); reset(); }} options={[{ value: '', label: 'Any size' }, ...(['Massive', 'Very large', 'Large', 'Moderate'] as const).map((b) => ({ value: b, label: b }))]} />
            <Select label="Sort by" value={sort} onChange={(v) => { setSort(v); reset(); }} options={[{ value: 'date', label: 'Newest first' }, { value: 'size', label: 'Largest first' }]} />
          </>}
        </div>
        {pg.rows.length === 0 ? <Empty>No records match these filters.</Empty> : (
          <ul className="space-y-2.5" aria-live="polite">
            {tab === 'breaches' ? (pg.rows as unknown as typeof breachRows).map((b) => (
              <li key={b.id} className="rounded-lg border border-ink-line bg-ink-900/60 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <ExtLink href={b.url}>{b.name}</ExtLink>
                  <span className="chip border-ink-line text-soft">{sizeBand(b.accounts)}</span>
                  <span className="chip border-ink-line text-soft">{fmtCompact(b.accounts)} accounts</span>
                  {!b.verified && <span className="chip border-amber/40 text-amber">unverified</span>}
                  {b.country && <span className="chip border-ink-line text-soft" title={b.country.basis}>{b.country.name} (estimated)</span>}
                </div>
                <p className="mt-2 text-sm leading-6 text-soft">{clipText(b.description, 280)}</p>
                <p className="mt-2 font-mono text-[11.5px] text-ink-mute">Breach {fmtDate(b.breachDate)} · added to HIBP {fmtDate(b.addedDate)} · {b.dataClasses.slice(0, 5).join(', ')}{b.dataClasses.length > 5 ? ` +${b.dataClasses.length - 5}` : ''}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2"><VerificationBadge v={b.verification} /><ConfidenceBadge c={b.confidence} /></div>
              </li>
            )) : (pg.rows as unknown as typeof eventRows).map((e) => (
              <li key={e.id} className="rounded-lg border border-ink-line bg-ink-900/60 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <ExtLink href={e.wikipedia ?? e.url}>{e.name}</ExtLink>
                  {e.countries.map((c) => <span key={c.name} className="chip border-ink-line text-soft">{c.name}</span>)}
                </div>
                {e.description && <p className="mt-2 text-sm text-soft">{e.description}</p>}
                <p className="mt-2 font-mono text-[11.5px] text-ink-mute">{fmtDate(e.date, e.precision)}{e.precision === 'approx' ? ' (day approximate)' : ''}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2"><VerificationBadge v={e.verification} /><ConfidenceBadge c={e.confidence} /></div>
              </li>
            ))}
          </ul>
        )}
        <Pagination page={pg.page} pages={pg.pages} onPage={setPage} total={list.length} size={size} />
        <Disclosure summary="How these records are filtered and classified">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-soft">
            <li>HIBP: {incidents.hibp.excluded.fabricated} breaches flagged as fabricated and {incidents.hibp.excluded.sensitive} flagged as sensitive are excluded. Retired and spam-list entries are kept but labelled.</li>
            <li>Wikidata is community edited. An event with an English Wikipedia article is rated MEDIUM confidence, one without is LOW.</li>
            <li>Confidence reflects how well the record is sourced, not how severe the incident was.</li>
          </ul>
        </Disclosure>
      </section>
    </div>
  );
}

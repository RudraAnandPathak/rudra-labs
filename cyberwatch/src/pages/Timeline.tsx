import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFile } from '../lib/data';
import { fmtDate, fmtCompact } from '../lib/format';
import { Empty, ErrorState, ExtLink, Loading, PageHeader, Panel, Provenance, SearchInput, Select, SourceNote } from '../components/ui';
import { Columns, COLORS } from '../components/Charts';
import { SeverityBadge, KevBadge } from '../components/Badges';
import type { TimelineEvent } from '../lib/types';

const TYPES: { id: TimelineEvent['type']; label: string; color: string }[] = [
  { id: 'milestone', label: 'Milestones', color: COLORS.cy },
  { id: 'vulnerability', label: 'Vulnerabilities', color: COLORS.rd },
  { id: 'incident', label: 'Incidents', color: COLORS.amber },
  { id: 'breach', label: 'Data breaches', color: COLORS.vio },
  { id: 'advisory', label: 'CERT-In advisories', color: COLORS.grn },
];
const LIMIT = 80;

export default function Timeline() {
  const { data, loading, error, reload } = useFile('timeline');
  const [on, setOn] = useState<Set<string>>(new Set(['milestone', 'vulnerability', 'incident']));
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [desc, setDesc] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [shown, setShown] = useState(LIMIT);

  const base = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return data.items.filter((e) => on.has(e.type) && (!cat || e.category === cat) && (!needle || `${e.title} ${e.detail ?? ''} ${e.cve ?? ''}`.toLowerCase().includes(needle)));
  }, [data, on, cat, q]);

  const inRange = useMemo(() => base.filter((e) => (!from || e.date.slice(0, 4) >= from) && (!to || e.date.slice(0, 4) <= to)).sort((a, b) => (desc ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)) || a.id.localeCompare(b.id)), [base, from, to, desc]);

  const perYear = useMemo(() => {
    const m = new Map<string, Record<string, number>>();
    for (const e of base) { const y = e.date.slice(0, 4); const r = m.get(y) ?? {}; r[e.type] = (r[e.type] ?? 0) + 1; m.set(y, r); }
    if (!m.size) return [];
    const ys = [...m.keys()].map(Number); const lo = Math.min(...ys), hi = Math.max(...ys);
    const out: Record<string, unknown>[] = [];
    for (let y = lo; y <= hi; y++) out.push({ year: String(y), ...(m.get(String(y)) ?? {}) });
    return out;
  }, [base]);

  if (loading) return <Loading label="Loading the timeline" />;
  if (error || !data) return <ErrorState message={error ?? 'No data'} onRetry={reload} />;
  const years = Array.from(new Set(data.items.map((e) => e.date.slice(0, 4)))).sort();
  const cats = Object.keys(data.categories).sort();
  const toggle = (t: string) => { const n = new Set(on); if (n.has(t)) n.delete(t); else n.add(t); setOn(n); setShown(LIMIT); };
  const decades = Array.from(new Set(years.map((y) => y.slice(0, 3) + '0')));
  const list = inRange.slice(0, shown);
  const byYear: { year: string; items: TimelineEvent[] }[] = [];
  for (const e of list) { const y = e.date.slice(0, 4); const last = byYear[byYear.length - 1]; if (last?.year === y) last.items.push(e); else byYear.push({ year: y, items: [e] }); }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Module 07" title="Threat timeline">
        Incidents, major vulnerability disclosures and milestones from 1988 to today. Choose what to include, narrow the years and open any entry for its source.
      </PageHeader>

      <Panel title="Show" sub="Select the kinds of event to include.">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Event types">
          {TYPES.map((t) => {
            const n = data.items.filter((e) => e.type === t.id).length;
            const active = on.has(t.id);
            return (
              <button key={t.id} type="button" aria-pressed={active} onClick={() => toggle(t.id)}
                className={`btn !min-h-[44px] ${active ? 'border-cy/60 bg-cy/10 text-white' : 'text-ink-mute'}`}>
                <span aria-hidden className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: active ? t.color : '#46557a' }} />{t.label} <span className="ml-1.5 font-mono text-xs text-ink-mute">{n}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <SearchInput label="Search" value={q} onChange={(v) => { setQ(v); setShown(LIMIT); }} placeholder="Name, CVE or keyword" />
          <Select label="From year" value={from} onChange={(v) => { setFrom(v); setShown(LIMIT); }} options={[{ value: '', label: 'Earliest' }, ...years.map((y) => ({ value: y, label: y }))]} />
          <Select label="To year" value={to} onChange={(v) => { setTo(v); setShown(LIMIT); }} options={[{ value: '', label: 'Latest' }, ...years.map((y) => ({ value: y, label: y }))]} />
          <Select label="Category" value={cat} onChange={(v) => { setCat(v); setShown(LIMIT); }} options={[{ value: '', label: 'Any category' }, ...cats.map((c) => ({ value: c, label: c }))]} />
          <Select label="Order" value={desc ? 'new' : 'old'} onChange={(v) => setDesc(v === 'new')} options={[{ value: 'new', label: 'Newest first' }, { value: 'old', label: 'Oldest first' }]} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="label">Jump to</span>
          {decades.map((d) => (<button key={d} type="button" className="chip hover:border-cy/50 hover:text-white" onClick={() => { setFrom(d.slice(0, 3) + '0'); setTo(String(Math.min(Number(d) + 9, 2100))); setShown(LIMIT); }}>{d}s</button>))}
          <button type="button" className="chip hover:border-cy/50 hover:text-white" onClick={() => { setFrom(''); setTo(''); }}>All years</button>
        </div>
      </Panel>

      <Panel title="Density by year" sub="How many entries fall in each year for the selected kinds. Busier years reflect better records, not only more attacks.">
        {perYear.length === 0 ? <p className="text-sm text-ink-mute">Nothing selected.</p> : (
          <Columns stacked data={perYear} x="year" height={210} series={TYPES.filter((t) => on.has(t.id)).map((t) => ({ key: t.id, name: t.label, color: t.color }))} />
        )}
      </Panel>

      <p className="text-sm text-soft" aria-live="polite"><b className="text-white">{inRange.length}</b> entries{from || to ? ` between ${from || years[0]} and ${to || years[years.length - 1]}` : ''}</p>

      {inRange.length === 0 ? <Empty>No entries match. Select at least one kind of event, or widen the years.</Empty> : (
        <ol className="space-y-6">
          {byYear.map((g) => (
            <li key={g.year}>
              <h2 className="sticky top-14 z-10 mb-2 border-b border-ink-line bg-ink-950/90 py-1.5 font-mono text-lg font-semibold text-cy backdrop-blur">{g.year}</h2>
              <ul className="space-y-2 border-l border-ink-line pl-4">
                {g.items.map((e) => {
                  const t = TYPES.find((x) => x.id === e.type)!;
                  const isOpen = open === e.id;
                  return (
                    <li key={e.id} className="relative">
                      <span aria-hidden className="absolute -left-[21px] top-3.5 h-2.5 w-2.5 rounded-full border-2 border-ink-950" style={{ background: t.color }} />
                      <div className="rounded-lg border border-ink-line bg-ink-900/60">
                        <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : e.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 p-3 text-left">
                          <span className="font-mono text-[11.5px] text-ink-mute">{fmtDate(e.date, e.precision)}{e.precision === 'approx' ? ' (approx.)' : ''}</span>
                          <span className="text-sm font-medium text-white">{e.title}</span>
                          <span className="chip border-ink-line text-ink-mute">{t.label.replace(/s$/, '')}</span>
                          {e.cvss?.score != null && <SeverityBadge severity={e.cvss.severity} score={e.cvss.score} />}
                          {e.kev && <KevBadge ransomware={e.kev.ransomware} />}
                          {e.accounts ? <span className="chip border-ink-line text-ink-mute">{fmtCompact(e.accounts)} accounts</span> : null}
                        </button>
                        {isOpen && (
                          <div className="space-y-2 border-t border-ink-line p-3 text-sm leading-6 text-soft">
                            {e.detail && <p>{e.detail}</p>}
                            <p className="text-xs text-ink-mute">Category: {e.category}{e.countries?.length ? ` · ${e.countries.join(', ')}` : ''}</p>
                            <p className="flex flex-wrap gap-x-4 gap-y-1">
                              <ExtLink href={e.url}>{e.source}</ExtLink>
                              {e.cve && <Link className="link" to={`/vulns/${e.cve}`}>Open {e.cve}</Link>}
                            </p>
                            <Provenance rec={e} />
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      )}
      {shown < inRange.length && <div className="text-center"><button className="btn" onClick={() => setShown(shown + LIMIT)}>Show {Math.min(LIMIT, inRange.length - shown)} more</button></div>}
      <SourceNote source="Wikipedia, NVD, CISA, CERT-In, Wikidata and Have I Been Pwned" note="Each entry names its own source. Milestones are an editorial selection; their citations are shown in each entry." />
    </div>
  );
}

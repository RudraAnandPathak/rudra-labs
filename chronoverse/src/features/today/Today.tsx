import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ExternalLink } from 'lucide-react';
import { EVENTS, PEOPLE, DOCUMENTS, DISCOVERIES } from '../../content';
import { fmtYear, mdLabel, todayMd } from '../../lib/dates';
import { PageHeader, Loading, cx, Tag } from '../../components/ui';

export interface TodayItem { year: number; text: string; kind: 'event' | 'birth' | 'death' | 'discovery'; href?: string; external?: boolean; source: string }

/** ChronoVerse's own dated records for a month-day. */
export function localToday(md: string): TodayItem[] {
  const out: TodayItem[] = [];
  EVENTS.forEach((e) => { if (e.date.md === md && !(e.date.approx === true)) out.push({ year: e.date.start, text: e.title, kind: 'event', href: `#/events/${e.id}`, source: 'ChronoVerse record' }); if (e.date.endMd === md && e.date.end) out.push({ year: e.date.end, text: `${e.title} (ends)`, kind: 'event', href: `#/events/${e.id}`, source: 'ChronoVerse record' }); });
  PEOPLE.forEach((p) => { if (p.born?.md === md && !p.born.approx) out.push({ year: p.born.y, text: `Birth of ${p.name}`, kind: 'birth', href: `#/people/${p.id}`, source: 'ChronoVerse record' }); if (p.died?.md === md && !p.died.approx) out.push({ year: p.died.y, text: `Death of ${p.name}`, kind: 'death', href: `#/people/${p.id}`, source: 'ChronoVerse record' }); });
  DOCUMENTS.forEach((d) => { if (d.date.md === md) out.push({ year: d.date.start, text: d.title, kind: 'event', href: `#/archive/${d.id}`, source: 'ChronoVerse record' }); });
  DISCOVERIES.forEach((d) => { if (d.found.md === md) out.push({ year: d.found.start, text: d.title, kind: 'discovery', href: `#/discoveries/${d.id}`, source: 'ChronoVerse record' }); });
  return out.sort((a, b) => a.year - b.year);
}

/** Nearest dated ChronoVerse records to a month-day (used when nothing matches exactly). */
export function nearestLocal(md: string, n = 4) {
  const [m, d] = md.split('-').map(Number);
  const doy = (mm: number, dd: number) => (mm - 1) * 31 + dd;
  const t = doy(m, d);
  const pool = EVENTS.filter((e) => e.date.md).map((e) => ({ e, dist: Math.min(Math.abs(doy(...(e.date.md!.split('-').map(Number) as [number, number])) - t), 372 - Math.abs(doy(...(e.date.md!.split('-').map(Number) as [number, number])) - t)) }));
  return pool.sort((a, b) => a.dist - b.dist).slice(0, n).map((x) => x.e);
}

type State = { status: 'loading' } | { status: 'ok'; items: TodayItem[]; remote: boolean; note?: string };

export function useToday(md: string): State {
  const [s, set] = useState<State>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    const local = localToday(md);
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    fetch(`./api/today?md=${md}`, { signal: ctrl.signal, headers: { accept: 'application/json' } })
      .then(async (r) => { if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(String(r.status)); return r.json(); })
      .then((j: { items: TodayItem[] }) => { if (alive) set({ status: 'ok', items: [...local, ...j.items.map((x) => ({ ...x, external: true }))], remote: true }); })
      .catch(() => { if (alive) set({ status: 'ok', items: local, remote: false, note: 'The live Wikipedia feed is not reachable from this page, so only ChronoVerse\'s own dated records are shown.' }); })
      .finally(() => clearTimeout(t));
    return () => { alive = false; ctrl.abort(); };
  }, [md]);
  return s;
}

const KIND_LABEL = { event: 'Event', birth: 'Born', death: 'Died', discovery: 'Discovery' };

export function TodayList({ md, limit, compact }: { md: string; limit?: number; compact?: boolean }) {
  const s = useToday(md);
  const [kind, setKind] = useState<'all' | TodayItem['kind']>('all');
  const items = useMemo(() => (s.status === 'ok' ? s.items.filter((i) => kind === 'all' || i.kind === kind) : []), [s, kind]);
  if (s.status === 'loading') return <Loading label="Looking up this date…" />;
  const shown = limit ? items.slice(0, limit) : items;
  return (
    <div className="space-y-3">
      {!compact && <div className="flex flex-wrap gap-1.5">{(['all', 'event', 'birth', 'death', 'discovery'] as const).map((k) => <button key={k} onClick={() => setKind(k)} className={cx('rounded-full border px-3 py-1 text-[13px]', kind === k ? 'border-gold bg-gold/15 text-gold2' : 'border-rule2 text-mist')}>{k === 'all' ? 'All' : KIND_LABEL[k]}</button>)}</div>}
      {shown.length === 0 ? (
        <div className="text-[14px] text-mist">
          <p>No ChronoVerse records fall on {mdLabel(md)} yet.</p>
          <p className="mt-2 text-fog">Nearest dated records:</p>
          <ul className="mt-1 space-y-1">{nearestLocal(md).map((e) => <li key={e.id}><a className="text-gold underline" href={`#/events/${e.id}`}>{e.title}</a> <span className="text-fog">— {mdLabel(e.date.md!)} {fmtYear(e.date.start)}</span></li>)}</ul>
        </div>
      ) : (
        <ol className="space-y-2.5">
          {shown.map((it, i) => (
            <li key={i} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
              <span className="display text-right text-[20px] font-semibold leading-6 text-gold2 tabular">{it.year < 0 ? `${-it.year} BCE` : it.year}</span>
              <span className="text-[14px] leading-snug">
                <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-wide text-fog">{KIND_LABEL[it.kind]}</span>
                {it.href ? <a href={it.href} target={it.external ? '_blank' : undefined} rel="noreferrer" className="hover:text-gold">{it.text}{it.external && <ExternalLink size={11} className="ml-1 inline opacity-60" />}</a> : it.text}
                <span className="block text-[11px] text-fog">{it.source}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      {s.note && <p className="text-[12px] text-fog">{s.note}</p>}
      {s.remote && <p className="text-[12px] text-fog">Includes entries from Wikipedia's “On this day” feed (CC BY-SA), linked to their articles.</p>}
    </div>
  );
}

export function TodayPage() {
  const [md, setMd] = useState(todayMd());
  const [m, d] = md.split('-').map(Number);
  return (
    <>
      <PageHeader kicker="Today in History" title={mdLabel(md)}>Events, births and deaths that fall on this calendar date, using your device's local date. Dates are Gregorian; for events before 1582 the date usually follows the source's convention.</PageHeader>
      <div className="mx-auto max-w-[900px] px-5 py-8">
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <CalendarDays size={18} className="text-gold" />
          <label className="text-[13px] text-mist">Choose another date
            <input type="date" className="ml-2 h-9 rounded-full border border-rule2 bg-deep px-3 text-[14px] text-ivory" value={`${md === '02-29' ? 2024 : new Date().getFullYear()}-${md}`} onChange={(e) => { const v = e.target.value.slice(5); if (/^\d{2}-\d{2}$/.test(v)) setMd(v); }} aria-label="Month and day" />
          </label>
          {md !== todayMd() && <button className="text-[13px] text-gold underline" onClick={() => setMd(todayMd())}>Back to today</button>}
          <Tag>{m}/{d}</Tag>
        </div>
        <TodayList md={md} />
      </div>
    </>
  );
}

import { useMemo, useState } from 'react';
import { useFiles } from '../lib/data';
import { fmtDate, plural, todayIso, ageDays } from '../lib/format';
import { Disclosure, Empty, ErrorState, ExtLink, Loading, Notice, PageHeader, Pagination, Panel, SearchInput, Select, SourceNote, Toggle } from '../components/ui';
import { ConfidenceBadge, CveChip, VerificationBadge } from '../components/Badges';
import { paginate } from '../lib/vulnData';
import { clipText } from '../lib/text';

const KIND_LABEL: Record<string, string> = { report: 'Reporting', analysis: 'Analysis', advisory: 'Official advisory' };

export default function News() {
  const { data, loading, error, reload } = useFiles('news');
  const [q, setQ] = useState('');
  const [pub, setPub] = useState('');
  const [kind, setKind] = useState('');
  const [range, setRange] = useState('0');
  const [multi, setMulti] = useState(false);
  const [page, setPage] = useState(1);
  const reset = () => setPage(1);

  const rows = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    const today = todayIso();
    return data.news.items.filter((n) => {
      if (kind && n.kind !== kind) return false;
      if (pub && n.publisher !== pub && !n.also.some((a) => a.publisher === pub)) return false;
      if (multi && n.also.length === 0) return false;
      if (range !== '0' && n.published && ageDays(n.published, today) > Number(range)) return false;
      if (needle && !`${n.title} ${n.excerpt} ${n.cves.join(' ')} ${n.tags.join(' ')}`.toLowerCase().includes(needle)) return false;
      return true;
    }).sort((a, b) => (b.publishedAt ?? b.published ?? '').localeCompare(a.publishedAt ?? a.published ?? ''));
  }, [data, q, pub, kind, range, multi]);

  if (loading) return <Loading label="Loading news" />;
  if (error || !data) return <ErrorState message={error ?? 'No data'} onRetry={reload} />;
  const { news } = data;
  const pg = paginate(rows, page, 15);
  const failed = news.feeds.filter((f) => !f.ok);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Module 04" title="Security news">
        Headlines from {news.feeds.length} public security feeds, gathered into one list. The same story from several outlets is shown once, and each story says which outlet published it first.
      </PageHeader>
      <Notice tone="info" title="Reporting is not confirmation">
        A news story tells you what a journalist or researcher says happened. It is labelled <b>Reporting</b> or <b>Analysis</b>. Only items from national security agencies are labelled <b>Official advisory</b>. CYBERWATCH never upgrades one to the other. Excerpts are short; the original article is one click away.
      </Notice>

      <div className="panel panel-pad grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <SearchInput label="Search" value={q} onChange={(v) => { setQ(v); reset(); }} placeholder="Keyword or CVE" />
        <Select label="Type" value={kind} onChange={(v) => { setKind(v); reset(); }} options={[{ value: '', label: 'All types' }, ...Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))]} />
        <Select label="Publisher" value={pub} onChange={(v) => { setPub(v); reset(); }} options={[{ value: '', label: 'All publishers' }, ...news.byPublisher.map((p) => ({ value: p.publisher, label: `${p.publisher} (${p.count})` }))]} />
        <Select label="Published" value={range} onChange={(v) => { setRange(v); reset(); }} options={[{ value: '0', label: 'Any time held' }, { value: '2', label: 'Last 2 days' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }]} />
        <div className="flex items-end"><Toggle label="Reported by several outlets" checked={multi} onChange={(v) => { setMulti(v); reset(); }} /></div>
      </div>

      <p className="text-sm text-soft" aria-live="polite"><b className="text-white">{rows.length}</b> {plural(rows.length, 'story', 'stories')}{news.itemsBeforeGrouping > news.count && <> · {news.itemsBeforeGrouping - news.count} duplicates merged</>}</p>

      {pg.rows.length === 0 ? <Empty>No stories match these filters.</Empty> : (
        <ul className="space-y-2.5">
          {pg.rows.map((s) => (
            <li key={s.id} className="rounded-lg border border-ink-line bg-ink-900/60 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`chip ${s.kind === 'advisory' ? 'border-grn/50 text-grn' : s.kind === 'analysis' ? 'border-bl/50 text-bl' : 'border-ink-line text-soft'}`}>{KIND_LABEL[s.kind]}</span>
                <span className="font-mono text-[11.5px] text-ink-mute">{s.publisher} · {fmtDate(s.published)}</span>
              </div>
              <h3 className="mt-2 text-[15.5px] font-medium leading-6"><a className="text-white hover:text-cy-soft" href={s.url} target="_blank" rel="noreferrer noopener">{s.title}<span className="sr-only"> (opens in a new tab)</span></a></h3>
              {s.excerpt && <p className="mt-1 text-sm leading-6 text-soft">{clipText(s.excerpt, 260)}</p>}
              {s.cves.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{s.cves.slice(0, 6).map((c) => <CveChip key={c} id={c} />)}</div>}
              {s.also.length > 0 && (
                <p className="mt-2 text-xs leading-5 text-ink-mute">Also reported by {s.also.map((a, i) => (<span key={a.url}>{i > 0 && ', '}<ExtLink href={a.url}>{a.publisher}</ExtLink></span>))}</p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2"><VerificationBadge v={s.verification} /><ConfidenceBadge c={s.confidence} /></div>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={pg.page} pages={pg.pages} onPage={setPage} total={rows.length} size={15} />

      <Panel title="Feeds" sub={`Retrieved ${fmtDate(news.retrieved)}. ${news.feeds.length - failed.length} of ${news.feeds.length} responded.`}>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {news.feeds.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-3 rounded-lg border border-ink-line bg-ink-900/60 px-3 py-2 text-sm">
              <span><ExtLink href={f.url}>{f.publisher}</ExtLink><span className="ml-2 text-[11px] text-ink-mute">{KIND_LABEL[f.kind]}</span></span>
              <span className={f.ok ? 'font-mono text-xs text-grn' : 'font-mono text-xs text-rd'} title={f.error}>{f.ok ? `${f.items} items` : 'failed'}</span>
            </li>
          ))}
        </ul>
        {failed.length > 0 && <p className="mt-2 text-xs text-amber">Feeds that failed last time are retried on the next update. Their stories are missing from this list.</p>}
      </Panel>
      <Disclosure summary="How duplicates are detected">
        <p className="text-sm leading-6 text-soft">Two items are treated as the same story when they share a canonical URL (tracking parameters removed), when they name the same CVE and share at least two significant title words, or when their titles overlap by at least half of their words with four or more in common. The earliest in the feeds is shown, and the rest are listed under "Also reported by". The rules are deliberately cautious: a missed duplicate is better than hiding a different story.</p>
      </Disclosure>
      <SourceNote source="Publisher RSS and Atom feeds" note="Headlines and short excerpts belong to their publishers." />
    </div>
  );
}

import { FormEvent, Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useFiles } from '../lib/data';
import { EXAMPLES, ask, buildDocs, type Answer, type Block, type Ctx, type Source } from '../lib/analyst';
import { Index } from '../lib/search';
import { getCveLive, getEpssLive } from '../lib/nvdLive';
import { snapshotMap, enrich } from '../lib/vulnData';
import { fmtDate } from '../lib/format';
import { ErrorState, ExtLink, Loading, Notice, PageHeader, Disclosure } from '../components/ui';
import { ConfidenceBadge, VerificationBadge } from '../components/Badges';
import type { Confidence, Cve, Verification } from '../lib/types';



interface Turn { id: number; answer: Answer }

function Cited({ text, turn }: { text: string; turn: number }) {
  return <>{text.split(/(\[\d+\])/).map((part, i) => {
    const m = part.match(/^\[(\d+)\]$/);
    return m ? <a key={i} href={`#src-${turn}-${m[1]}`} className="mx-0.5 rounded bg-cy/10 px-1 font-mono text-[11px] text-cy-soft no-underline hover:bg-cy/20" aria-label={`Source ${m[1]}`}>{part}</a> : <Fragment key={i}>{part}</Fragment>;
  })}</>;
}

function Blocks({ blocks, turn }: { blocks: Block[]; turn: number }) {
  return (
    <div className="space-y-3 text-[14.5px] leading-7 text-soft">
      {blocks.map((b, i) => {
        if (b.kind === 'p') return <p key={i}><Cited text={b.text} turn={turn} /></p>;
        if (b.kind === 'list') return <ul key={i} className="list-disc space-y-1.5 pl-5">{b.items.map((t, j) => <li key={j}><Cited text={t} turn={turn} /></li>)}</ul>;
        if (b.kind === 'note') return <p key={i} className="rounded-lg border border-ink-line bg-ink-900/70 p-3 text-[13px] leading-6 text-ink-mute">{b.text}</p>;
        return (
          <div key={i} className="overflow-x-auto"><table className="w-full min-w-[420px] text-sm">
            <thead><tr>{b.head.map((h, j) => <th key={j} className="th">{h}</th>)}</tr></thead>
            <tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k} className={k === 0 ? 'td font-medium text-white' : 'td'}>{c}</td>)}</tr>)}</tbody>
          </table></div>
        );
      })}
    </div>
  );
}

function SourceList({ sources, turn }: { sources: Source[]; turn: number }) {
  if (!sources.length) return null;
  return (
    <div className="mt-4 border-t border-ink-line pt-3">
      <p className="label mb-2">Sources</p>
      <ol className="space-y-2">
        {sources.map((s) => (
          <li key={s.n} id={`src-${turn}-${s.n}`} className="scroll-mt-24 text-[13px] leading-5 text-soft">
            <span className="mr-2 font-mono text-cy-soft">[{s.n}]</span>
            {s.route ? <Link className="link" to={s.route}>{s.title}</Link> : <ExtLink href={s.url}>{s.title}</ExtLink>}
            <span className="ml-2 text-ink-mute">{s.source}{s.date ? ` · ${fmtDate(s.date)}` : ''}{s.retrieved ? ` · retrieved ${fmtDate(s.retrieved)}` : ''}</span>
            <span className="ml-2 inline-flex flex-wrap gap-1 align-middle"><VerificationBadge v={s.verification as Verification} /><ConfidenceBadge c={s.confidence as Confidence} /></span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> => Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

export default function Analyst() {
  const { data, loading, error, reload } = useFiles('vulns', 'notable', 'kev', 'advisories', 'news', 'cwe', 'trends', 'manifest');
  const [sp, setSp] = useSearchParams();
  const [text, setText] = useState(sp.get('q') ?? '');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const counter = useRef(0);
  const auto = useRef(false);

  const ctx: Ctx | null = useMemo(() => {
    if (!data) return null;
    const kevMap = new Map(data.kev.items.map((k) => [k.id, k]));
    const base = snapshotMap(data.vulns, data.notable);
    const cves = new Map<string, Cve>();
    for (const [id, c] of base) cves.set(id, enrich(c, kevMap, {}));
    const docs = buildDocs({ kev: data.kev.items, cves, advisories: data.advisories.items, news: data.news.items, cwe: data.cwe.items, retrieved: data.manifest.retrieved });
    return {
      index: new Index(docs), kev: data.kev.items, kevDate: data.kev.dateReleased, kevUrl: data.kev.catalogUrl, cves, advisories: data.advisories.items,
      news: data.news.items, cwe: data.cwe.items, trends: data.trends, retrieved: data.manifest.retrieved,
      fetchCve: async (id) => {
        const c = await withTimeout(getCveLive(id), 9000);
        if (!c) return null;
        const ep = await withTimeout(getEpssLive([id]), 4000).catch(() => ({} as Record<string, never>));
        const e = (ep as Record<string, { score: number; percentile: number; date?: string }>)[id];
        return { ...c, epss: e ?? null, origin: 'live' as const };
      },
    };
  }, [data]);

  const run = useCallback(async (q: string) => {
    if (!ctx || !q.trim()) return;
    setBusy(true);
    try {
      const answer = await ask(q, ctx);
      setTurns((t) => [{ id: ++counter.current, answer }, ...t]);
      setText('');
    } finally { setBusy(false); }
  }, [ctx]);

  useEffect(() => {
    const q = sp.get('q');
    if (ctx && q && !auto.current) { auto.current = true; void run(q); const n = new URLSearchParams(sp); n.delete('q'); setSp(n, { replace: true }); }
  }, [ctx, sp, run, setSp]);

  if (loading) return <Loading label="Loading the analyst's sources" />;
  if (error || !data || !ctx) return <ErrorState message={error ?? 'No data'} onRetry={reload} />;
  const onSubmit = (e: FormEvent) => { e.preventDefault(); void run(text); };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Module 08" title="AI security analyst">
        Ask about a CVE, an advisory or a security term. Every answer is built from retrieved records and shows exactly which sources it used.
      </PageHeader>
      <Notice tone="info" title="How this analyst works, and what it is not">
        It is a retrieval assistant, not a generative AI. It recognises your question, retrieves matching records (NVD, CISA KEV, CERT-In, news, glossary, lessons), and assembles an answer from them with fixed templates. It cannot invent facts, but it also cannot reason beyond its sources. It will not help build or run attacks. Open "How this answer was made" under any answer to see the steps.
      </Notice>

      <form onSubmit={onSubmit} className="panel panel-pad space-y-3" role="search">
        <label htmlFor="ask" className="label">Your question</label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input id="ask" className="input flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Explain CVE-2021-44228, or what is a zero-day?" autoComplete="off" maxLength={400} />
          <button type="submit" className="btn btn-primary sm:w-32" disabled={busy || !text.trim()}>{busy ? 'Working…' : 'Ask'}</button>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Example questions">
          {EXAMPLES.map((e) => <button key={e} type="button" className="chip hover:border-cy/50 hover:text-white" disabled={busy} onClick={() => void run(e)}>{e}</button>)}
        </div>
      </form>

      {turns.length === 0 && <p className="text-sm text-ink-mute">Answers appear here, newest first. Nothing you type is stored or sent anywhere except a CVE identifier, which is looked up on NVD.</p>}

      <div className="space-y-5" aria-live="polite">
        {turns.map((t) => (
          <article key={t.id} className={`panel panel-pad ${t.answer.refused ? 'border-amber/50' : ''}`} aria-label={`Answer to: ${t.answer.asked}`}>
            <p className="label mb-1">You asked</p>
            <p className="mb-4 text-[15px] font-medium text-white">{t.answer.asked}</p>
            <Blocks blocks={t.answer.blocks} turn={t.id} />
            <SourceList sources={t.answer.sources} turn={t.id} />
            <Disclosure summary="How this answer was made">
              <ol className="list-decimal space-y-1.5 pl-5 text-[13px] leading-6 text-soft">{t.answer.how.map((h, i) => <li key={i}>{h}</li>)}</ol>
            </Disclosure>
          </article>
        ))}
      </div>
    </div>
  );
}

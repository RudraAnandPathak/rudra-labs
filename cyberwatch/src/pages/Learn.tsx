import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { GLOSSARY, GLOSSARY_SOURCE } from '../content/glossary';
import { GUIDES } from '../content/defence';
import { LESSONS, lessonById } from '../content/lessons';
import { shuffled } from '../lib/quiz';
import Quiz from '../components/Quiz';
import { Empty, ExtLink, Notice, PageHeader, Panel, SearchInput, Select, Tabs } from '../components/ui';

type Tab = 'lessons' | 'glossary' | 'guides' | 'quiz';

export function LessonPage() {
  const { lesson } = useParams();
  const l = lessonById(lesson ?? '');
  const [done, setDone] = useState<Set<number>>(new Set());
  if (!l) return <div className="space-y-4"><Empty>There is no lesson called “{lesson}”.</Empty><Link to="/learn" className="link">Back to the learning centre</Link></div>;
  const idx = LESSONS.findIndex((x) => x.id === l.id);
  const nextL = LESSONS[idx + 1];
  return (
    <article className="space-y-6">
      <Link to="/learn" className="link text-sm">← Learning centre</Link>
      <header>
        <p className="label text-cy">{l.level} · {l.minutes} min read</p>
        <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{l.title}</h1>
        <p className="mt-2 max-w-2xl text-base leading-7 text-ink-mute">{l.summary}</p>
      </header>
      <div className="space-y-6">
        {l.sections.map((s) => (
          <section key={s.h} className="max-w-3xl">
            <h2 className="mb-2 text-xl font-semibold">{s.h}</h2>
            {s.p.map((p, i) => <p key={i} className="mb-3 text-[15px] leading-7 text-soft">{p}</p>)}
          </section>
        ))}
      </div>
      <Panel title="Do this" sub="Tick each one as you go. Ticks are not saved.">
        <ul className="space-y-2">
          {l.actions.map((a, i) => (
            <li key={i}><label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-ink-line bg-ink-900/60 p-3 text-sm leading-6 text-soft">
              <input type="checkbox" className="mt-1.5 h-4 w-4 accent-cyan-400" checked={done.has(i)} onChange={() => setDone((d) => { const n = new Set(d); if (n.has(i)) n.delete(i); else n.add(i); return n; })} />
              <span className={done.has(i) ? 'text-ink-mute line-through' : ''}>{a}</span>
            </label></li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-ink-mute" aria-live="polite">{done.size} of {l.actions.length} done</p>
      </Panel>
      <div>
        <h2 className="mb-3 text-xl font-semibold">Check your understanding</h2>
        <Quiz questions={l.quiz} title={`Quiz: ${l.title}`} />
      </div>
      <Panel title="Sources and further reading" sub="Public guidance this lesson follows.">
        <ul className="space-y-1.5 text-sm">{l.sources.map((s) => <li key={s.url + s.label}><ExtLink href={s.url}>{s.label}</ExtLink></li>)}</ul>
        <p className="mt-3 text-xs text-ink-mute">Lessons are educational guidance written for CYBERWATCH. For a live incident, contact your bank, your organisation\'s security team or the authorities.</p>
      </Panel>
      <div className="flex flex-wrap gap-3">
        {nextL && <Link className="btn btn-primary" to={`/learn/${nextL.id}`}>Next: {nextL.title}</Link>}
        {l.id === 'phishing' && <Link className="btn" to="/phishing">Try the Phishing Lab</Link>}
        {['passwords', 'mfa', 'updates', 'backups'].includes(l.id) && <Link className="btn" to="/scorecard">Check your habits</Link>}
      </div>
    </article>
  );
}

export default function Learn() {
  const [sp, setSp] = useSearchParams();
  const term = sp.get('term');
  const tab = (sp.get('tab') as Tab) || (term ? 'glossary' : 'lessons');
  const [q, setQ] = useState(term ?? '');
  const [group, setGroup] = useState('');
  const [round, setRound] = useState(0);
  useEffect(() => { if (term) setQ(term); }, [term]);
  const setTab = (t: Tab) => { const n = new URLSearchParams(sp); n.set('tab', t); n.delete('term'); setSp(n, { replace: true }); };

  const terms = useMemo(() => {
    const n = q.trim().toLowerCase();
    return GLOSSARY.filter((t) => (!group || t.group === group) && (!n || `${t.term} ${(t.aka ?? []).join(' ')} ${t.def}`.toLowerCase().includes(n))).sort((a, b) => a.term.localeCompare(b.term));
  }, [q, group]);
  const groups = Array.from(new Set(GLOSSARY.map((t) => t.group)));
  const mixed = useMemo(() => shuffled(LESSONS.flatMap((l) => l.quiz.map((x) => ({ ...x, from: l.title }))), 7 + round).slice(0, 10), [round]);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Module 09" title="Learning centre">
        Plain-language lessons, quizzes, a glossary and defensive guides. Aimed at beginners, written to be practical, and every lesson cites the public guidance it follows.
      </PageHeader>
      <Tabs label="Learning sections" value={tab} onChange={setTab} tabs={[{ id: 'lessons', label: `Lessons (${LESSONS.length})` }, { id: 'glossary', label: `Glossary (${GLOSSARY.length})` }, { id: 'guides', label: 'Defensive guides' }, { id: 'quiz', label: 'Mixed quiz' }]} />

      {tab === 'lessons' && (
        <div className="space-y-6">
          {(['Start here', 'Everyday', 'Deeper'] as const).map((lv) => (
            <section key={lv} aria-labelledby={`lv-${lv}`}>
              <h2 id={`lv-${lv}`} className="mb-3 text-lg font-semibold">{lv}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {LESSONS.filter((l) => l.level === lv).map((l) => (
                  <Link key={l.id} to={`/learn/${l.id}`} className="panel panel-pad block transition hover:border-cy/50 hover:shadow-glow">
                    <p className="font-mono text-[11px] text-ink-mute">{l.minutes} min · {l.quiz.length} questions</p>
                    <h3 className="mt-1 text-base font-semibold text-white">{l.title}</h3>
                    <p className="mt-1.5 text-[13px] leading-6 text-ink-mute">{l.summary}</p>
                  </Link>
                ))}
              </div>
            </section>
          ))}
          <Notice tone="info" title="Also see">The <Link className="link" to="/phishing">Phishing Awareness Lab</Link> for practice and the <Link className="link" to="/scorecard">Security Scorecard</Link> to see where to start.</Notice>
        </div>
      )}

      {tab === 'glossary' && (
        <div className="space-y-4">
          <div className="panel panel-pad grid gap-3 sm:grid-cols-2">
            <SearchInput label="Search terms" value={q} onChange={setQ} placeholder="e.g. zero-day, CVSS, passkey" />
            <Select label="Group" value={group} onChange={setGroup} options={[{ value: '', label: 'All groups' }, ...groups.map((g) => ({ value: g, label: g }))]} />
          </div>
          <p className="text-sm text-soft" aria-live="polite"><b className="text-white">{terms.length}</b> of {GLOSSARY.length} terms</p>
          {terms.length === 0 ? <Empty>No term matches “{q}”.</Empty> : (
            <dl className="grid gap-3 lg:grid-cols-2">
              {terms.map((t) => (
                <div key={t.term} id={`term-${t.term}`} className={`rounded-lg border bg-ink-900/60 p-4 ${term === t.term ? 'border-cy/60' : 'border-ink-line'}`}>
                  <dt className="flex flex-wrap items-baseline gap-2"><span className="text-[15px] font-semibold text-white">{t.term}</span><span className="chip border-ink-line text-ink-mute">{t.group}</span></dt>
                  {t.aka && <p className="mt-0.5 text-xs text-ink-mute">Also: {t.aka.join(', ')}</p>}
                  <dd className="mt-2 text-sm leading-6 text-soft">{t.def}</dd>
                  {t.example && <dd className="mt-1.5 text-sm italic leading-6 text-ink-mute">Example: {t.example}</dd>}
                  {t.see && <dd className="mt-2 text-xs"><ExtLink href={t.see}>{t.seeLabel ?? 'Learn more'}</ExtLink></dd>}
                </div>
              ))}
            </dl>
          )}
          <p className="text-xs text-ink-mute">Definitions are written for CYBERWATCH in plain language. For formal definitions see the <ExtLink href={GLOSSARY_SOURCE.url}>{GLOSSARY_SOURCE.label}</ExtLink>.</p>
        </div>
      )}

      {tab === 'guides' && (
        <div className="space-y-4">
          <Notice tone="info" title="Defensive guides by weakness type">When a vulnerability is described by its weakness class (the CWE), these notes say what the flaw means and how to reduce risk, for people who use the software and for people who build it. They describe defence only.</Notice>
          <div className="grid gap-3 lg:grid-cols-2">
            {Object.entries(GUIDES).sort((a, b) => a[1].class.localeCompare(b[1].class)).map(([cwe, g]) => (
              <article key={cwe} className="panel panel-pad">
                <h3 className="text-[15px] font-semibold text-white">{g.class} <a className="link ml-2 font-mono text-xs" href={`https://cwe.mitre.org/data/definitions/${cwe.replace('CWE-', '')}.html`} target="_blank" rel="noreferrer noopener">{cwe}<span className="sr-only"> (opens in a new tab)</span></a></h3>
                <p className="mt-1.5 text-sm leading-6 text-soft">In plain terms: {g.plain}.</p>
                <p className="label mt-3">If you use the software</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-6 text-soft">{g.users.map((u) => <li key={u}>{u}</li>)}</ul>
                <p className="label mt-3">If you build it</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-6 text-soft">{g.builders.map((u) => <li key={u}>{u}</li>)}</ul>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'quiz' && (
        <div className="space-y-4">
          <p className="text-sm text-soft">Ten questions drawn from all the lessons. Choose an answer to see the explanation straight away.</p>
          <Quiz key={round} questions={mixed} title="Mixed quiz" onRestart={() => setRound((r) => r + 1)} />
        </div>
      )}
    </div>
  );
}

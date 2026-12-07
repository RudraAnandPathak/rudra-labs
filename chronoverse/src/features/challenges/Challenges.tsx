import { useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, RefreshCw, Trophy } from 'lucide-react';
import { CIVS, EVENTS, MONUMENTS, PEOPLE, PLACES, civById } from '../../content';
import { fmtYear, yearsBetween } from '../../lib/dates';
import { AtlasMap, kmBetween } from '../../components/geo';
import { Btn, PageHeader, cx, selectCls } from '../../components/ui';
import { useApp } from '../../store/app';

type Kind = 'year' | 'order' | 'rulers' | 'civ' | 'monument' | 'locate';
type Diff = 'easy' | 'medium' | 'hard';
const KINDS: [Kind, string, string][] = [
  ['year', 'Guess the year', 'When did it happen?'], ['order', 'Arrange chronologically', 'Put events in order'], ['rulers', 'Match rulers with empires', 'Who ruled where?'],
  ['civ', 'Identify the civilisation', 'Read the clue'], ['monument', 'Identify the monument', 'Read the description'], ['locate', 'Locate historical cities', 'Click the map'],
];

const shuffle = <T,>(xs: T[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mask = (text: string, words: string[]) => words.reduce((t, w) => (w.length > 3 ? t.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '▒▒▒') : t), text);
const exactEvents = EVENTS.filter((e) => !e.date.approx && !e.date.debated);

function Result({ score, children, onNext }: { score: number; children: React.ReactNode; onNext: () => void }) {
  return (
    <div className="rise mt-5 rounded-xl border border-gold/50 bg-deep p-4">
      <p className="display text-[28px] font-semibold text-gold2">{score} / 100</p>
      <div className="text-[15px] text-mist">{children}</div>
      <Btn variant="gold" className="mt-3" onClick={onNext}><RefreshCw size={15} />Next question</Btn>
    </div>
  );
}

function YearQ({ diff, done }: { diff: Diff; done: (s: number) => void }) {
  const [e] = useState(() => shuffle(diff === 'easy' ? exactEvents.filter((x) => x.date.start > 1400) : exactEvents)[0]);
  const [v, setV] = useState(''); const [era, setEra] = useState<'CE' | 'BCE'>('CE'); const [res, setRes] = useState<number | null>(null);
  const tol = { easy: 100, medium: 50, hard: 15 }[diff];
  const submit = () => { const g = (era === 'BCE' ? -1 : 1) * Math.abs(Number(v)); if (!g) return; const d = Math.abs(yearsBetween(g, e.date.start)); const s = Math.max(0, Math.round(100 - (d / tol) * 100)); setRes(s); };
  return (
    <div>
      <p className="display text-[28px] font-semibold leading-tight">{e.title}</p>
      <p className="mt-1 text-[15px] text-mist">{e.summary.replace(/\b\d{3,4}\b/g, '▒▒▒▒')}</p>
      {res === null ? (
        <form className="mt-4 flex flex-wrap gap-2" onSubmit={(ev) => { ev.preventDefault(); submit(); }}>
          <input className="h-10 w-32 rounded-full border border-rule2 bg-deep px-4 text-ivory" inputMode="numeric" value={v} onChange={(ev) => setV(ev.target.value.replace(/\D/g, ''))} placeholder="Year" aria-label="Your year guess" />
          <select className={selectCls} value={era} onChange={(ev) => setEra(ev.target.value as 'CE')} aria-label="Era"><option>CE</option><option>BCE</option></select>
          <Btn variant="gold" type="submit" disabled={!v}>Check</Btn>
          <span className="self-center text-[12px] text-fog">Full marks for the exact year; zero beyond ±{tol} years.</span>
        </form>
      ) : <Result score={res} onNext={() => done(res)}>It happened in <strong className="text-ivory">{fmtYear(e.date.start)}</strong>. <a className="text-gold underline" href={`#/events/${e.id}`}>Read about it</a></Result>}
    </div>
  );
}

function OrderQ({ diff, done }: { diff: Diff; done: (s: number) => void }) {
  const n = diff === 'hard' ? 5 : 4;
  const [items, setItems] = useState(() => { let pool = shuffle(exactEvents); if (diff === 'hard') { const c = pool[0].date.start; pool = pool.filter((x) => Math.abs(x.date.start - c) < 800); } const uniq: typeof pool = []; pool.forEach((x) => { if (uniq.length < n && !uniq.some((u) => u.date.start === x.date.start)) uniq.push(x); }); return shuffle(uniq); });
  const [res, setRes] = useState<number | null>(null);
  const move = (i: number, d: number) => { const a = [...items]; [a[i], a[i + d]] = [a[i + d], a[i]]; setItems(a); };
  const correct = [...items].sort((a, b) => a.date.start - b.date.start);
  return (
    <div>
      <p className="display text-[26px] font-semibold">Earliest at the top</p>
      <ol className="mt-3 space-y-2">
        {items.map((e, i) => (
          <li key={e.id} className={cx('flex items-center gap-2 rounded-xl border p-3', res !== null ? (correct[i].id === e.id ? 'border-ok/60' : 'border-rust/60') : 'border-rule2 bg-deep/60')}>
            <span className="display w-6 text-[20px] text-gold2">{i + 1}</span><span className="flex-1">{e.title}{res !== null && <span className="ml-2 text-[13px] text-gold2">{fmtYear(e.date.start)}</span>}</span>
            {res === null && <><button disabled={i === 0} onClick={() => move(i, -1)} className="grid h-8 w-8 place-items-center rounded-full border border-rule2 disabled:opacity-30" aria-label={`Move ${e.title} up`}><ArrowUp size={14} /></button><button disabled={i === items.length - 1} onClick={() => move(i, 1)} className="grid h-8 w-8 place-items-center rounded-full border border-rule2 disabled:opacity-30" aria-label={`Move ${e.title} down`}><ArrowDown size={14} /></button></>}
          </li>
        ))}
      </ol>
      {res === null ? <Btn variant="gold" className="mt-4" onClick={() => setRes(Math.round((items.filter((e, i) => correct[i].id === e.id).length / items.length) * 100))}>Check order</Btn>
        : <Result score={res} onNext={() => done(res)}>Correct order: {correct.map((e) => `${e.title} (${fmtYear(e.date.start)})`).join(' → ')}</Result>}
    </div>
  );
}

function RulersQ({ diff, done }: { diff: Diff; done: (s: number) => void }) {
  const [pairs] = useState(() => { const ppl = shuffle(PEOPLE.filter((p) => (p.roles.includes('Ruler') || p.roles.includes('Emperor')) && p.civs?.length)); const out: { p: (typeof ppl)[0]; civ: string }[] = []; ppl.forEach((p) => { const c = p.civs![0]; if (out.length < (diff === 'easy' ? 3 : 4) && !out.some((o) => o.civ === c)) out.push({ p, civ: c }); }); return out; });
  const civs = useMemo(() => shuffle(pairs.map((x) => x.civ)), [pairs]);
  const [ans, setAns] = useState<Record<string, string>>({}); const [res, setRes] = useState<number | null>(null);
  return (
    <div>
      <p className="display text-[26px] font-semibold">Match each ruler to the state they ruled</p>
      <ul className="mt-3 space-y-2">{pairs.map(({ p, civ }) => (
        <li key={p.id} className={cx('flex flex-wrap items-center gap-3 rounded-xl border p-3', res !== null ? (ans[p.id] === civ ? 'border-ok/60' : 'border-rust/60') : 'border-rule2 bg-deep/60')}>
          <span className="min-w-[180px] flex-1 font-semibold">{p.name}</span>
          <select className={selectCls} value={ans[p.id] ?? ''} disabled={res !== null} onChange={(e) => setAns({ ...ans, [p.id]: e.target.value })} aria-label={`Empire for ${p.name}`}><option value="">Choose…</option>{civs.map((c) => <option key={c} value={c}>{civById.get(c)?.name}</option>)}</select>
          {res !== null && ans[p.id] !== civ && <span className="text-[13px] text-gold2">→ {civById.get(civ)?.name}</span>}
        </li>
      ))}</ul>
      {res === null ? <Btn variant="gold" className="mt-4" disabled={Object.keys(ans).length < pairs.length} onClick={() => setRes(Math.round((pairs.filter((x) => ans[x.p.id] === x.civ).length / pairs.length) * 100))}>Check matches</Btn>
        : <Result score={res} onNext={() => done(res)}>Open any profile to learn more about these rulers.</Result>}
    </div>
  );
}

function ChoiceQ({ kind, diff, done }: { kind: 'civ' | 'monument'; diff: Diff; done: (s: number) => void }) {
  const [q] = useState(() => {
    if (kind === 'civ') {
      const pool = CIVS.filter((c) => c.profile); const t = shuffle(pool)[0];
      const field = shuffle(['architecture', 'economy', 'political', 'trade', 'science'] as const)[0];
      const others = shuffle(pool.filter((c) => c.id !== t.id));
      const distract = (diff === 'hard' ? [...others.filter((c) => c.region === t.region), ...others.filter((c) => c.region !== t.region)] : others).slice(0, 3);
      return { clue: mask(t.profile![field], [...t.name.split(/[\s()]+/), ...(t.capitals ?? []).flatMap((c) => c.split(/[\s(),]+/))]), answer: t.id, options: shuffle([t, ...distract]).map((c) => ({ id: c.id, label: c.name })), href: `#/civilisations/${t.id}`, label: `Clue (${field})` };
    }
    const t = shuffle(MONUMENTS)[0];
    const others = shuffle(MONUMENTS.filter((m) => m.id !== t.id));
    const distract = (diff === 'hard' ? [...others.filter((m) => m.country === t.country), ...others.filter((m) => m.country !== t.country)] : others).slice(0, 3);
    return { clue: mask(`${t.context} ${diff === 'easy' ? t.significance : ''}`, [...t.name.split(/[\s()]+/), t.location.split(',')[0]]), answer: t.id, options: shuffle([t, ...distract]).map((m) => ({ id: m.id, label: m.name })), href: `#/monuments/${t.id}`, label: `Built ${fmtYear(t.period.start)} (approx.)` };
  });
  const [pick, setPick] = useState<string | null>(null);
  return (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-wide text-gold">{q.label}</p>
      <p className="prose-hist mt-1 text-parch">{q.clue}</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">{q.options.map((o) => <button key={o.id} disabled={!!pick} onClick={() => setPick(o.id)} className={cx('rounded-xl border p-3 text-left', pick ? (o.id === q.answer ? 'border-ok bg-ok/10' : o.id === pick ? 'border-rust bg-rust/10' : 'border-rule2 opacity-60') : 'border-rule2 bg-deep/60 hover:border-gold')}>{o.label}</button>)}</div>
      {pick && <Result score={pick === q.answer ? 100 : 0} onNext={() => done(pick === q.answer ? 100 : 0)}>{pick === q.answer ? 'Correct. ' : 'Not this time. '}<a className="text-gold underline" href={q.href}>Read the full record</a></Result>}
    </div>
  );
}

function LocateQ({ diff, done }: { diff: Diff; done: (s: number) => void }) {
  const [p] = useState(() => shuffle(PLACES.filter((x) => x.kind !== 'archaeological-site' || diff !== 'easy'))[0]);
  const [g, setG] = useState<[number, number] | null>(null); const [res, setRes] = useState<number | null>(null);
  const tol = { easy: 2500, medium: 1200, hard: 500 }[diff];
  const km = g ? kmBetween(g, p.coords) : 0;
  return (
    <div>
      <p className="display text-[28px] font-semibold">Where was {p.name}?</p>
      <p className="text-[14px] text-mist">{p.summary.replace(new RegExp(p.name, 'g'), 'This place')}</p>
      <div className="mt-3"><AtlasMap height={380} points={[]} onMapClick={(ll) => res === null && setG(ll)} guess={g} answer={res !== null ? p.coords : null} /></div>
      {res === null ? <Btn variant="gold" className="mt-3" disabled={!g} onClick={() => setRes(km < 150 ? 100 : Math.max(0, Math.round(100 - (km / tol) * 100)))}>{g ? 'Confirm location' : 'Click the map to place your guess'}</Btn>
        : <Result score={res} onNext={() => done(res)}>Your guess was <strong className="text-ivory">{Math.round(km).toLocaleString()} km</strong> away. {p.name} is in today's {p.modern}.</Result>}
    </div>
  );
}

export default function ChallengesPage() {
  const [kind, setKind] = useState<Kind>('year');
  const [diff, setDiff] = useState<Diff>('medium');
  const [round, setRound] = useState(0);
  const { stats, record, resetStats } = useApp();
  const done = (s: number) => { record(kind, s); setRound((r) => r + 1); };
  const key = `${kind}-${diff}-${round}`;
  return (
    <>
      <PageHeader kicker="Interactive History Challenges" title="Test your sense of the past">Randomised questions generated from the ChronoVerse database, with explanations and links back to the records. Scores are kept only in this browser.</PageHeader>
      <div className="mx-auto grid max-w-[1240px] gap-6 px-5 py-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <div className="space-y-1">{KINDS.map(([k, l, s]) => <button key={k} onClick={() => { setKind(k); setRound((r) => r + 1); }} className={cx('w-full rounded-xl border px-3 py-2.5 text-left', kind === k ? 'border-gold bg-gold/10' : 'border-rule2 hover:border-gold/50')}><span className="block font-semibold">{l}</span><span className="text-[12px] text-fog">{s}{stats[k] ? ` · avg ${Math.round(stats[k].total / stats[k].played)} · ${stats[k].played} played` : ''}</span></button>)}
            <div className="rounded-xl border border-dashed border-rule2 px-3 py-2.5 text-[13px] text-fog"><span className="block font-semibold text-mist">Compare historical maps</span>Needs reviewed historical boundary data — not available yet.</div>
          </div>
          <div><p className="mb-1.5 text-[12px] font-semibold text-gold">Difficulty</p><div className="flex gap-1">{(['easy', 'medium', 'hard'] as Diff[]).map((d) => <button key={d} onClick={() => { setDiff(d); setRound((r) => r + 1); }} className={cx('flex-1 rounded-full border py-1.5 text-[13px] capitalize', diff === d ? 'border-gold bg-gold/15 text-gold2' : 'border-rule2 text-mist')}>{d}</button>)}</div></div>
          <div className="rounded-xl border border-rule2 p-3"><p className="flex items-center gap-1.5 text-[13px] font-semibold text-gold"><Trophy size={14} />Progress</p>
            {Object.keys(stats).length === 0 ? <p className="mt-1 text-[13px] text-fog">No rounds yet.</p> : <ul className="mt-1 space-y-0.5 text-[13px] text-mist">{KINDS.filter(([k]) => stats[k]).map(([k, l]) => <li key={k}>{l}: best {stats[k].best}, average {Math.round(stats[k].total / stats[k].played)}</li>)}</ul>}
            {Object.keys(stats).length > 0 && <button className="mt-2 text-[12px] text-fog underline" onClick={resetStats}>Reset progress</button>}
          </div>
        </aside>
        <section className="rounded-2xl border border-rule2 bg-navy p-6" key={key}>
          {kind === 'year' && <YearQ diff={diff} done={done} />}
          {kind === 'order' && <OrderQ diff={diff} done={done} />}
          {kind === 'rulers' && <RulersQ diff={diff} done={done} />}
          {kind === 'civ' && <ChoiceQ kind="civ" diff={diff} done={done} />}
          {kind === 'monument' && <ChoiceQ kind="monument" diff={diff} done={done} />}
          {kind === 'locate' && <LocateQ diff={diff} done={done} />}
        </section>
      </div>
    </>
  );
}

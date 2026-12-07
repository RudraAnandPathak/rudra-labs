import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CHANNEL_LABEL, SCENARIOS, type Part, type Scenario } from '../content/phishing';
import { MAX_PER_ROUND, clueIds, scoreRound, tier, type RoundResult } from '../lib/phishScore';
import { Disclosure, Notice, PageHeader, Panel } from '../components/ui';

type Phase = 'intro' | 'reading' | 'revealed' | 'done';

function SegText({ s, pi, flagged, toggle, reveal }: { s: Scenario; pi: number; flagged: Set<string>; toggle: (k: string) => void; reveal: boolean }) {
  const part = s.parts[pi];
  return <>{part.segs.map((seg, si) => {
    const key = `${pi}:${si}`;
    const on = flagged.has(key);
    let cls = 'seg';
    if (reveal) cls += ` seg-static ${seg.c ? (on ? 'seg-hit' : 'seg-miss') : on ? 'seg-bad' : ''}`;
    else if (on) cls += ' seg-on';
    return <button key={key} type="button" className={cls} aria-pressed={on} onClick={() => !reveal && toggle(key)} disabled={reveal} title={reveal ? undefined : 'Select if this looks suspicious'}>{seg.t}</button>;
  })}</>;
}

function Message({ s, flagged, toggle, reveal }: { s: Scenario; flagged: Set<string>; toggle: (k: string) => void; reveal: boolean }) {
  const row = (p: Part, i: number) => {
    const t = <SegText s={s} pi={i} flagged={flagged} toggle={toggle} reveal={reveal} />;
    switch (p.slot) {
      case 'from': return <p key={i} className="text-[13px]"><span className="label mr-2">From</span>{t}</p>;
      case 'replyto': return <p key={i} className="text-[13px]"><span className="label mr-2">{p.label ?? 'Reply-To'}</span>{t}</p>;
      case 'subject': return <p key={i} className="text-[14.5px] font-semibold text-white"><span className="label mr-2 font-normal">Subject</span>{t}</p>;
      case 'meta': return <p key={i} className="text-[13px] text-ink-mute">{t}</p>;
      case 'url': return <p key={i} className="break-all rounded border border-ink-line bg-ink-950 px-2 py-1.5 font-mono text-[12.5px] text-soft"><span className="label mr-2 !text-[10px]">{p.label ?? 'Link goes to'}</span>{t}</p>;
      case 'link': return <p key={i}><span className="inline-block rounded-md bg-bl/80 px-3 py-2 text-sm font-medium text-white">{t}</span></p>;
      case 'attachment': return <p key={i} className="text-[13px]"><span className="label mr-2">Attachment</span>{t}</p>;
      case 'line': return <p key={i} className="rounded-lg bg-ink-900 px-3 py-2 text-[14px] leading-6 text-soft">{t}</p>;
      default: return <p key={i} className="text-[14.5px] leading-7 text-soft">{t}</p>;
    }
  };
  return (
    <div className="space-y-2.5 rounded-xl border border-ink-line bg-ink-850 p-4 sm:p-5" role="group" aria-label={`${CHANNEL_LABEL[s.channel]} to assess`}>
      <p className="label">{CHANNEL_LABEL[s.channel]}</p>
      {s.parts.map(row)}
    </div>
  );
}

export default function Phishing() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [i, setI] = useState(0);
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [verdict, setVerdict] = useState<boolean | null>(null);
  const [results, setResults] = useState<RoundResult[]>([]);
  const s = SCENARIOS[i];

  const toggle = (k: string) => setFlagged((f) => { const n = new Set(f); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const flaggedIds = useMemo(() => {
    const out: string[] = [];
    flagged.forEach((k) => { const [pi, si] = k.split(':').map(Number); const seg = s.parts[pi]?.segs[si]; if (seg) out.push(seg.c ?? `x:${k}`); });
    return out;
  }, [flagged, s]);

  const submit = (v: boolean) => {
    setVerdict(v);
    setResults((r) => [...r, scoreRound(s, { verdict: v, flagged: flaggedIds })]);
    setPhase('revealed');
  };
  const next = () => {
    if (i + 1 >= SCENARIOS.length) { setPhase('done'); return; }
    setI(i + 1); setFlagged(new Set()); setVerdict(null); setPhase('reading');
  };
  const restart = () => { setI(0); setFlagged(new Set()); setVerdict(null); setResults([]); setPhase('intro'); };

  const total = results.reduce((a, r) => a + r.points, 0);
  const max = SCENARIOS.length * MAX_PER_ROUND;
  const pct = Math.round((total / max) * 100);
  const last = results[results.length - 1];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Module 05" title="Phishing awareness lab">
        Practise spotting scams on realistic but entirely fictional messages. Nothing here can harm you, and nothing you do is stored or sent.
      </PageHeader>
      <Notice tone="info" title="Everything in this lab is invented">
        The brands, people, numbers and addresses are fictional. Web addresses end in <span className="font-mono">.example</span>, a name reserved so it can never belong to a real site. The lab never links out, never sends anything, and imitates no real company.
      </Notice>

      {phase === 'intro' && (
        <Panel title={`${SCENARIOS.length} messages, some genuine`} sub="About ten minutes.">
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-soft">
            <li>Read each message. <b className="text-white">Select any part that looks suspicious</b>: tap or click a phrase, an address or a link. Select nothing if it looks fine.</li>
            <li>Decide whether the message is <b className="text-white">phishing or genuine</b>. Some of them are genuine, and wrongly accusing them costs points.</li>
            <li>See which clues you found, which you missed, and why each matters.</li>
          </ol>
          <p className="mt-3 text-sm text-ink-mute">Scoring: 3 points for the right verdict, up to 2 for finding the real clues, minus ½ point for each thing you flagged that was fine. Maximum {MAX_PER_ROUND} per message.</p>
          <button className="btn btn-primary mt-4" onClick={() => setPhase('reading')}>Start</button>
        </Panel>
      )}

      {(phase === 'reading' || phase === 'revealed') && (
        <section aria-labelledby="scn" className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <p className="font-mono text-xs text-ink-mute">Message {i + 1} of {SCENARIOS.length}</p>
            <div className="h-1.5 flex-1 overflow-hidden rounded bg-ink-line" role="progressbar" aria-valuemin={0} aria-valuemax={SCENARIOS.length} aria-valuenow={i + (phase === 'revealed' ? 1 : 0)}><div className="h-full bg-cy transition-all" style={{ width: `${((i + (phase === 'revealed' ? 1 : 0)) / SCENARIOS.length) * 100}%` }} /></div>
            <p className="font-mono text-xs text-ink-mute">{total.toFixed(1)} pts</p>
          </div>
          <h2 id="scn" className="text-lg font-semibold">{s.title}</h2>
          <p className="text-sm text-soft">{s.setup}</p>
          <Message s={s} flagged={flagged} toggle={toggle} reveal={phase === 'revealed'} />

          {phase === 'reading' && (
            <div className="panel panel-pad space-y-3">
              <p className="text-sm text-soft" aria-live="polite">{flagged.size === 0 ? 'Nothing selected yet.' : `${flagged.size} ${flagged.size === 1 ? 'part' : 'parts'} marked as suspicious.`}</p>
              <p className="label">Your verdict</p>
              <div className="flex flex-wrap gap-3">
                <button className="btn btn-danger" onClick={() => submit(true)}>This is phishing</button>
                <button className="btn" onClick={() => submit(false)}>This looks genuine</button>
              </div>
            </div>
          )}

          {phase === 'revealed' && last && (
            <div className="space-y-4" aria-live="polite">
              <div className={`rounded-xl border p-4 ${last.verdictOk ? 'border-grn/50 bg-grn/10' : 'border-rd/50 bg-rd/10'}`}>
                <p className="font-semibold text-white">{last.verdictOk ? 'Correct.' : 'Not quite.'} You said {verdict ? 'phishing' : 'genuine'}; it is {s.phish ? 'phishing' : 'genuine'}. <span className="font-mono text-sm font-normal text-soft">+{last.points.toFixed(1)} of {MAX_PER_ROUND}</span></p>
                <p className="mt-1 text-sm leading-6 text-soft">{s.verdict}</p>
              </div>
              {clueIds(s).length > 0 ? (
                <Panel title="The warning signs">
                  <ul className="space-y-3">
                    {clueIds(s).map((id) => {
                      const hit = last.found.includes(id);
                      return (<li key={id} className="text-sm leading-6"><span className={`mr-2 chip ${hit ? 'border-grn/50 text-grn' : 'border-amber/50 text-amber'}`}>{hit ? 'You found it' : 'You missed it'}</span><b className="text-white">{s.clues[id].label}.</b> <span className="text-soft">{s.clues[id].why}</span></li>);
                    })}
                  </ul>
                  {last.falseFlags.length > 0 && <p className="mt-3 text-sm text-soft">You also marked {last.falseFlags.length} {last.falseFlags.length === 1 ? 'part' : 'parts'} that were not warning signs (shown struck through).</p>}
                </Panel>
              ) : (
                <Panel title="Why it is fine">
                  <p className="text-sm leading-6 text-soft">Nothing here was a warning sign. Being careful does not mean distrusting everything: look for pressure, mismatched addresses and requests that do not make sense.{last.falseFlags.length > 0 && ` You marked ${last.falseFlags.length} ${last.falseFlags.length === 1 ? 'part' : 'parts'} (struck through), which cost ${(last.falseFlags.length * 0.5).toFixed(1)} points.`}</p>
                </Panel>
              )}
              <Panel title="What to do"><p className="text-sm leading-6 text-soft">{s.action}</p></Panel>
              <button className="btn btn-primary" onClick={next}>{i + 1 >= SCENARIOS.length ? 'See my score' : 'Next message'}</button>
            </div>
          )}
        </section>
      )}

      {phase === 'done' && (
        <section className="space-y-5" aria-live="polite">
          <Panel title="Your result">
            <p className="text-5xl font-bold text-white">{pct}<span className="text-2xl text-ink-mute">%</span></p>
            <p className="mt-1 font-mono text-sm text-ink-mute">{total.toFixed(1)} of {max} points</p>
            <p className="mt-3 text-lg font-semibold text-cy-soft">{tier(pct).name}</p>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-soft">{tier(pct).text}</p>
            <p className="mt-3 text-sm text-ink-mute">This is a learning exercise, not a test of your intelligence. Real scams are built to catch everyone sometimes, so good habits matter more than a perfect score.</p>
            <div className="mt-4 flex flex-wrap gap-3"><button className="btn btn-primary" onClick={restart}>Try again</button><Link className="btn" to="/learn/phishing">Read the lesson</Link><Link className="btn" to="/scorecard">Check your habits</Link></div>
          </Panel>
          <Disclosure summary="Message by message" defaultOpen>
            <ul className="divide-y divide-ink-line text-sm">
              {SCENARIOS.map((sc, k) => (
                <li key={sc.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span><span className="mr-2 font-mono text-xs text-ink-mute">{k + 1}</span><span className="text-white">{sc.title}</span> <span className="ml-1 text-ink-mute">({sc.phish ? 'phishing' : 'genuine'})</span></span>
                  <span className={results[k]?.verdictOk ? 'font-mono text-grn' : 'font-mono text-rd'}>{results[k]?.verdictOk ? 'right call' : 'wrong call'} · {results[k]?.points.toFixed(1)}/{MAX_PER_ROUND}</span>
                </li>
              ))}
            </ul>
          </Disclosure>
        </section>
      )}
    </div>
  );
}

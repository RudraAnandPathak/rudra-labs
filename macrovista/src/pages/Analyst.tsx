import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { KNOWN_INDICATORS, type Topic } from '../../shared/context-build';
import { RANGE } from '../../shared/scenarios';
import { partnerBreakdown } from '../../shared/trade';
import { QuestionBox, Thread } from '../components/Analyst';
import { CountryPicker, IndicatorSelect, Loading, Panel } from '../components/ui';
import { useConversation } from '../lib/analyst';
import { useCountries } from '../lib/data';
import { useTrade } from '../lib/trade';

type Mode = 'auto' | 'country' | 'compare' | 'indicator' | 'trade' | 'risk' | 'scenario';
const MODES: [Mode, string][] = [['auto', 'Work it out from my question'], ['country', 'One country'], ['compare', 'Compare countries'], ['indicator', 'One indicator'], ['trade', 'Trade'], ['risk', 'Exposure indicators'], ['scenario', 'A scenario result']];
type Scen = 'oil' | 'fx' | 'rates' | 'recession' | 'disruption';
const SCEN: Record<Scen, { label: string; param: string; text: string; unit: string; range: readonly [number, number]; dflt: number }> = {
  oil: { label: 'Oil price shock', param: 'priceChangePct', text: 'Oil price change', unit: '%', range: RANGE.o1, dflt: 30 },
  fx: { label: 'Currency depreciation', param: 'depreciationPct', text: 'Depreciation against the US$', unit: '%', range: RANGE.f1, dflt: 15 },
  rates: { label: 'Interest rates', param: 'changePp', text: 'Interest-rate change', unit: 'pp', range: RANGE.r1, dflt: 2 },
  recession: { label: 'Global recession', param: 'worldGrowthShockPp', text: 'World growth shock', unit: 'pp', range: RANGE.c1, dflt: -3 },
  disruption: { label: 'Trade disruption', param: 'lossPct', text: 'Trade lost with the partner', unit: '%', range: RANGE.d2, dflt: 50 },
};
const SUGGEST: Record<Mode, string[]> = {
  auto: ['How is India’s economy performing?', 'How does Germany compare with Japan?', 'What are the major economic vulnerabilities of Brazil?', 'How has inflation changed in India?', 'भारत की अर्थव्यवस्था के बारे में बताइए', 'What is a trade deficit?'],
  country: ['Summarise this economy using the latest data.', 'What stands out in the recent growth and inflation figures?', 'What data is missing for this country?'],
  compare: ['Which of these countries has the highest per-person income, and in which year?', 'How do growth and inflation differ between them?', 'What should I be careful about when comparing these numbers?'],
  indicator: ['What does this indicator measure?', 'What does the recent trend show?', 'How does this compare with other countries?', 'What are the limitations of this indicator?'],
  trade: ['Who are the main trading partners?', 'How concentrated is trade, and what does that mean?', 'Is there a difference between the two countries’ reported figures?'],
  risk: ['Which indicators are in the highest-exposure quartile?', 'Explain the exposure indicators for this country in plain language.', 'Which indicators are missing and why does that matter?'],
  scenario: ['Explain these results in plain language.', 'Which results are observations and which are model outputs?', 'What are the main limitations of this scenario?'],
};

function fromParam(p: string | null): { mode: Mode; topic: Topic } | null {
  if (!p) return null;
  try {
    const t = JSON.parse(p) as Topic; const iso = (v: unknown) => typeof v === 'string' && /^[A-Z]{3}$/.test(v);
    if (t.type === 'country' && iso(t.iso3)) return { mode: 'country', topic: t };
    if (t.type === 'compare' && Array.isArray(t.iso3s) && t.iso3s.every(iso)) return { mode: 'compare', topic: t };
    if (t.type === 'indicator' && KNOWN_INDICATORS.includes(t.indicator) && Array.isArray(t.iso3s) && t.iso3s.every(iso)) return { mode: 'indicator', topic: t };
    if (t.type === 'trade' && iso(t.iso3)) return { mode: 'trade', topic: t };
    if (t.type === 'risk' && Array.isArray(t.iso3s) && t.iso3s.every(iso)) return { mode: 'risk', topic: t };
    if (t.type === 'scenario' && iso(t.iso3) && t.scenario in SCEN) return { mode: 'scenario', topic: t };
  } catch { /* ignore a malformed link */ }
  return null;
}

export function AnalystPage() {
  const [sp] = useSearchParams(); const init = useMemo(() => fromParam(sp.get('topic')), []); // eslint-disable-line react-hooks/exhaustive-deps
  const countries = useCountries(); const conv = useConversation();
  const [mode, setMode] = useState<Mode>(init?.mode ?? 'auto');
  const t0: any = init?.topic;
  const [sel, setSel] = useState<string[]>(t0?.iso3s ?? (t0?.iso3 ? [t0.iso3, ...(t0.partner ? [t0.partner] : [])] : ['IND']));
  const [indicator, setIndicator] = useState<string>(t0?.indicator ?? 'inflation');
  const [scen, setScen] = useState<Scen>(t0?.scenario ?? 'oil');
  const [val, setVal] = useState<number>(() => (t0?.params ? Number(t0.params[SCEN[(t0.scenario as Scen) ?? 'oil'].param] ?? SCEN.oil.dflt) : SCEN.oil.dflt));
  const [partner, setPartner] = useState<string>(t0?.params?.partner ?? '');
  const iso = sel[0] ?? '';
  const tf = useTrade(mode === 'scenario' && scen === 'disruption' && /^[A-Z]{3}$/.test(iso) ? iso : null);
  const partners = useMemo(() => (tf.data ? [...(partnerBreakdown(tf.data, 'M', tf.data.latestYear)?.rows ?? []).slice(0, 8), ...(partnerBreakdown(tf.data, 'X', tf.data.latestYear)?.rows ?? []).slice(0, 8)].map((r) => r.iso3).filter((v, i, a) => a.indexOf(v) === i) : []), [tf.data]);
  useEffect(() => { if (scen === 'disruption' && partners.length && !partners.includes(partner)) setPartner(partners[0]); }, [scen, partners, partner]);
  const names = useMemo(() => Object.fromEntries((countries.data ?? []).map((c) => [c.iso3, c.name])), [countries.data]);

  const sc = SCEN[scen]; const valid = Number.isFinite(val) && val >= sc.range[0] && val <= sc.range[1];
  const need = mode === 'compare' ? 2 : mode === 'auto' ? 0 : 1; const max = mode === 'risk' ? 3 : mode === 'trade' ? 2 : mode === 'country' || mode === 'scenario' ? 1 : 6;
  const topic: Topic | null = mode === 'auto' ? { type: 'auto' }
    : sel.length < need ? null
    : mode === 'country' ? { type: 'country', iso3: iso }
    : mode === 'compare' ? { type: 'compare', iso3s: sel }
    : mode === 'indicator' ? { type: 'indicator', indicator, iso3s: sel }
    : mode === 'trade' ? { type: 'trade', iso3: iso, partner: sel[1] }
    : mode === 'risk' ? { type: 'risk', iso3s: sel }
    : valid && (scen !== 'disruption' || partner) ? { type: 'scenario', scenario: scen, iso3: iso, params: { [sc.param]: val, ...(scen === 'disruption' ? { partner } : {}) } } : null;

  const pick = (m: Mode) => { setMode(m); setSel((s) => s.slice(0, m === 'risk' ? 3 : m === 'trade' ? 2 : m === 'country' || m === 'scenario' ? 1 : 6)); };
  return (
    <div className="space-y-6">
      <header className="settle">
        <h1 className="text-3xl font-semibold tracking-tight">Economic analyst</h1>
        <p className="prose-note mt-1 max-w-3xl">Ask about economies, trade, exposure indicators and scenario results. The platform calculates every number from its own data; the AI only explains them, and each answer is checked against that data before you see it. If the data does not cover a question, the answer says so.</p>
      </header>
      {countries.error && <Loading error={countries.error} what="countries" />}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[22rem_1fr]">
        <Panel title="What to ask about" sub="Choose the data the answer should use, or let the analyst work it out from your question.">
          <div className="space-y-3">
            <div><label htmlFor="mode" className="block text-xs font-medium text-muted">Context</label>
              <select id="mode" className="field w-full" value={mode} onChange={(e) => pick(e.target.value as Mode)}>{MODES.map(([m, l]) => <option key={m} value={m}>{l}</option>)}</select></div>
            {mode !== 'auto' && countries.data && <CountryPicker countries={countries.data.filter((c) => !c.aggregate)} selected={sel} onChange={(s) => setSel(s.slice(0, max))} max={max} label={mode === 'trade' ? 'Country, then optional partner' : max === 1 ? 'Country' : 'Add a country'} />}
            {mode === 'indicator' && <IndicatorSelect id="ind" value={indicator} onChange={setIndicator} />}
            {mode === 'scenario' && <>
              <div><label htmlFor="sc" className="block text-xs font-medium text-muted">Scenario</label>
                <select id="sc" className="field w-full" value={scen} onChange={(e) => { const s = e.target.value as Scen; setScen(s); setVal(SCEN[s].dflt); }}>{(Object.keys(SCEN) as Scen[]).map((k) => <option key={k} value={k}>{SCEN[k].label}</option>)}</select></div>
              <div><label htmlFor="sv" className="block text-xs font-medium text-muted">{sc.text} ({sc.unit}); allowed {sc.range[0]} to {sc.range[1]}</label>
                <input id="sv" type="number" className="field w-full" value={Number.isFinite(val) ? val : ''} onChange={(e) => setVal(e.target.value === '' ? NaN : Number(e.target.value))} aria-invalid={!valid} />
                {!valid && <p role="alert" className="mt-1 text-xs text-loss">Enter a value from {sc.range[0]} to {sc.range[1]}.</p>}</div>
              {scen === 'disruption' && <div><label htmlFor="sp" className="block text-xs font-medium text-muted">Partner</label>
                <select id="sp" className="field w-full" value={partner} onChange={(e) => setPartner(e.target.value)}>{partners.map((p) => <option key={p} value={p}>{names[p] ?? p}</option>)}</select></div>}
              <p className="text-xs leading-5 text-muted">Other assumptions use the scenario engine’s labelled defaults. Open the Scenario engine to change them, then use its “Explain with the AI analyst” button.</p>
            </>}
            {!topic && mode !== 'scenario' && <p role="status" className="text-xs text-muted">Select {need === 2 ? 'at least two countries' : 'a country'} to continue.</p>}
          </div>
        </Panel>
        <div className="min-w-0 space-y-4">
          <Panel title="Suggested questions">
            <div className="flex flex-wrap gap-2">{SUGGEST[mode].map((s) => <button key={s} type="button" disabled={conv.busy || !topic} className="rounded-full border border-rule bg-panel/70 px-3 py-1 text-left text-sm hover:border-cobalt disabled:opacity-50" onClick={() => topic && conv.ask(s, topic)}>{s}</button>)}</div>
          </Panel>
          <Panel title="Conversation" actions={conv.turns.length ? <button type="button" className="btn-quiet" onClick={conv.clear}>Clear</button> : undefined}>
            {!conv.turns.length && <p className="mb-3 text-sm text-muted">Ask a question, or choose a suggestion. Follow-up questions keep the same data context.</p>}
            <Thread turns={conv.turns} busy={conv.busy} />
            <div className="mt-4"><QuestionBox busy={conv.busy} disabled={!topic} onAsk={(q) => topic && conv.ask(q, topic)} placeholder={topic ? (mode === 'auto' ? 'For example: How does Germany compare with Japan?' : 'Ask a follow-up about this data') : 'Complete the selection first'} /></div>
          </Panel>
          <p className="text-xs leading-5 text-muted">Answers are generated by Google’s Gemini model from data prepared by MacroVista (World Bank WDI and WITS snapshots). They are not investment, policy or legal advice. Scenario results are simplified model outputs, not forecasts.</p>
        </div>
      </div>
    </div>
  );
}

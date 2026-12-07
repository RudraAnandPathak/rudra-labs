import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { calculators } from '../../calc/calculators';
import { formatSI, parseSI } from '../../calc/units';
import { cx, inputCls, IconButton, copyText } from '../../components/ui';

const groups = [...new Set(calculators.map((c) => c.group))];
const KEY = 'circuitforge.calc';
const load = (): Record<string, Record<string, string>> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };

export function Calculators() {
  const [active, setActive] = useState(calculators[0].id);
  const [saved, setSaved] = useState(load);
  const calc = calculators.find((c) => c.id === active)!;
  const raw = useMemo(() => Object.fromEntries(calc.inputs.map((i) => [i.key, saved[calc.id]?.[i.key] ?? i.def])), [calc, saved]);
  const values = useMemo(() => Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, parseSI(v)])), [raw]);
  const res = useMemo(() => { try { return calc.compute(values, raw); } catch { return { outputs: [], error: 'Could not compute with these inputs.' }; } }, [calc, values, raw]);
  const update = (k: string, v: string) => {
    const next = { ...saved, [calc.id]: { ...raw, [k]: v } };
    setSaved(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };
  const reset = () => { const next = { ...saved }; delete next[calc.id]; setSaved(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ } };
  const primary = res.outputs.find((o) => o.primary);

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      <nav className="shrink-0 overflow-x-auto border-b border-line p-3 md:w-60 md:overflow-y-auto md:border-b-0 md:border-r" aria-label="Calculators">
        <div className="flex gap-1 md:block">
          {groups.map((g) => (
            <div key={g} className="contents md:mb-3 md:block">
              <p className="hidden px-2 pb-1 text-[11px] font-medium text-mute md:block">{g}</p>
              {calculators.filter((c) => c.group === g).map((c) => (
                <button key={c.id} onClick={() => setActive(c.id)} className={cx('whitespace-nowrap rounded-md px-2.5 py-1.5 text-left text-[13px] md:block md:w-full', active === c.id ? 'bg-cyan/12 text-cyan' : 'text-dim hover:bg-raised hover:text-ink')}>{c.name}</button>
              ))}
            </div>
          ))}
        </div>
      </nav>
      <section className="min-w-0 flex-1 overflow-y-auto p-6">
        <div className="mx-auto grid max-w-[1040px] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div><h2 className="text-[24px] font-bold">{calc.name}</h2><p className="mt-1 text-[14px] text-dim">{calc.description}</p></div>
              <IconButton label="Reset to defaults" onClick={reset}><RotateCcw size={15} /></IconButton>
            </div>
            <p className="mt-3 inline-block rounded-md border border-line bg-panel px-3 py-1.5 font-mono text-[13px] text-cyan">{calc.formula}</p>
            <form className="mt-5 space-y-3.5" onSubmit={(e) => e.preventDefault()}>
              {calc.inputs.map((i) => {
                const v = raw[i.key];
                const invalid = i.type !== 'select' && i.type !== 'text' && v.trim() !== '' && Number.isNaN(parseSI(v));
                return (
                  <label key={i.key} className="block">
                    <span className="mb-1 flex justify-between text-[12px] font-medium text-dim"><span>{i.label}{i.optional && <span className="text-mute"> (optional)</span>}</span>{i.unit && <span className="font-mono text-mute">{i.unit}</span>}</span>
                    {i.type === 'select' ? (
                      <select className={inputCls} value={v} onChange={(e) => update(i.key, e.target.value)}>{i.options!.map((o) => <option key={o}>{o}</option>)}</select>
                    ) : (
                      <input className={cx(inputCls, 'font-mono', invalid && 'border-err')} value={v} onChange={(e) => update(i.key, e.target.value)} inputMode={i.type === 'text' ? 'text' : 'decimal'} aria-invalid={invalid} placeholder={i.optional ? 'leave empty to solve' : ''} />
                    )}
                    {invalid && <span className="mt-1 block text-[11px] text-err">Not a number. Use plain values or SI prefixes: 4.7k, 100n, 2.2u, 15m.</span>}
                    {i.hint && <span className="mt-1 block text-[11px] text-mute">{i.hint}</span>}
                  </label>
                );
              })}
            </form>
            <p className="mt-4 text-[12px] text-mute">Accepts SI prefixes (p n u m k M G) and RKM style (4k7). Inputs are remembered in this browser.</p>
          </div>
          <div className="space-y-3">
            <div className="rounded-2xl border border-line bg-panel p-6 grid-bg" aria-live="polite">
              {res.error ? <p className="text-[15px] text-warn">{res.error}</p> : primary ? (
                <>
                  <p className="text-[13px] text-dim">{primary.label}</p>
                  <p className="mt-1 break-words font-mono text-[clamp(30px,4vw,44px)] font-medium leading-tight text-cyan">{primary.plain ?? formatSI(primary.value, primary.unit)}</p>
                  <button className="mt-2 text-[12px] text-mute hover:text-ink" onClick={() => copyText(String(primary.value), 'Value copied')}>Copy exact value ({Number(primary.value.toPrecision(8))})</button>
                </>
              ) : null}
            </div>
            {!res.error && (
              <dl className="divide-y divide-line rounded-xl border border-line">
                {res.outputs.filter((o) => !o.primary).map((o) => <div key={o.label} className="flex justify-between gap-3 px-4 py-2.5 text-[14px]"><dt className="text-dim">{o.label}</dt><dd className="font-mono tabular">{o.plain ?? formatSI(o.value, o.unit)}</dd></div>)}
              </dl>
            )}
            {res.notes?.map((n) => <p key={n} className="text-[13px] text-dim">{n}</p>)}
            <p className="text-[11px] text-mute">Calculated estimates from ideal formulas — real parts have tolerances. Use Circuit Studio's solver to verify a full circuit.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

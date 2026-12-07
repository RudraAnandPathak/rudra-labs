import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { fmtDay, fmtInt } from '../lib/format';

/*
  Small, dependency-free SVG charts.
  Palette: --chart-a (correct / primary) and --chart-b (incorrect), validated for
  CVD separation in both themes. Every chart with two series carries a legend,
  every mark has a hover tooltip, and each chart offers a table fallback for screen readers.
*/

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e!.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

function niceMax(v: number): number {
  if (v <= 4) return 4;
  const mag = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * mag >= v) return m * mag;
  return 10 * mag;
}

/** Path for a bar with only its top corners rounded (data-end), anchored on the baseline. */
function topRoundedBar(x: number, y: number, w: number, h: number, r: number): string {
  if (h <= 0) return '';
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-text-soft">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: i.color }} aria-hidden="true" />
          {i.label}
        </span>
      ))}
    </div>
  );
}

function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 70), Math.max(70, width - 70));
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-rule-strong bg-surface px-3 py-2 text-xs shadow-lg"
      style={{ left, top: y - 8 }}
      role="presentation"
    >
      {children}
    </div>
  );
}

type Day = { day: string; attempts: number; correct: number };

/** Stacked daily bars: correct (bottom) and incorrect (top), with a 2px gap between segments. */
export function ActivityChart({ data, height = 200, caption }: { data: Day[]; height?: number; caption: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const tableId = useId();
  const padL = 34;
  const padB = 22;
  const padT = 8;
  const plotW = Math.max(0, width - padL);
  const plotH = height - padB - padT;
  const max = niceMax(Math.max(1, ...data.map((d) => d.attempts)));
  const step = data.length ? plotW / data.length : 0;
  const barW = Math.max(2, Math.min(18, step - 4));
  const y = (v: number) => padT + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max];

  return (
    <figure>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <figcaption className="text-sm text-text-soft">{caption}</figcaption>
        <Legend
          items={[
            { label: 'Correct', color: 'var(--chart-a)' },
            { label: 'Incorrect', color: 'var(--chart-b)' },
          ]}
        />
      </div>
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        {width > 0 ? (
          <svg width={width} height={height} role="img" aria-describedby={tableId} className="block overflow-visible">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={padL} x2={width} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeWidth={1} />
                <text x={padL - 8} y={y(t) + 4} textAnchor="end" className="figures fill-muted text-[11px]">
                  {fmtInt(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = padL + i * step + step / 2;
              const x = cx - barW / 2;
              const correctH = (d.correct / max) * plotH;
              const wrong = d.attempts - d.correct;
              const wrongH = (wrong / max) * plotH;
              const gap = d.correct > 0 && wrong > 0 ? 2 : 0;
              const base = padT + plotH;
              return (
                <g key={d.day} opacity={hover === null || hover === i ? 1 : 0.45}>
                  {d.correct > 0 && <path d={topRoundedBar(x, base - correctH, barW, correctH, wrong > 0 ? 0 : 3)} fill="var(--chart-a)" />}
                  {wrong > 0 && <path d={topRoundedBar(x, base - correctH - gap - wrongH, barW, wrongH, 3)} fill="var(--chart-b)" />}
                  <rect
                    x={padL + i * step}
                    y={padT}
                    width={step}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    tabIndex={-1}
                  />
                </g>
              );
            })}
            {data.length > 0 &&
              [0, Math.floor((data.length - 1) / 2), data.length - 1].map((i) => (
                <text
                  key={i}
                  x={padL + i * step + step / 2}
                  y={height - 4}
                  textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}
                  className="fill-muted text-[11px]"
                >
                  {fmtDay(data[i]!.day, { day: 'numeric', month: 'short' })}
                </text>
              ))}
          </svg>
        ) : (
          <div style={{ height }} />
        )}
        {hover !== null && data[hover] && (
          <Tooltip x={padL + hover * step + step / 2} y={y(data[hover].attempts)} width={width}>
            <div className="font-medium text-text">{fmtDay(data[hover].day, { weekday: 'short', day: 'numeric', month: 'short' })}</div>
            <div className="figures mt-1 text-text-soft">
              {fmtInt(data[hover].correct)} correct, {fmtInt(data[hover].attempts - data[hover].correct)} incorrect
            </div>
          </Tooltip>
        )}
      </div>
      <div className="sr-only">
        <table id={tableId}>
          <caption>{caption}</caption>
          <thead>
            <tr>
              <th>Day</th>
              <th>Attempts</th>
              <th>Correct</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.day}>
                <td>{d.day}</td>
                <td>{d.attempts}</td>
                <td>{d.correct}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export type HBarRow = { key: string; label: ReactNode; value: number; note?: string; highlight?: boolean; tooltip?: string };

/**
 * Horizontal bars with labels and values beside each bar (direct labelling).
 * If any row is highlighted, a two-entry legend explains the two colours.
 */
export function HBars({
  rows,
  caption,
  legend,
  format = fmtInt,
}: {
  rows: HBarRow[];
  caption: string;
  legend?: [string, string];
  format?: (n: number) => string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const tableId = useId();
  return (
    <figure>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <figcaption className="text-sm text-text-soft">{caption}</figcaption>
        {legend ? (
          <Legend
            items={[
              { label: legend[0], color: 'var(--chart-a)' },
              { label: legend[1], color: 'var(--chart-b)' },
            ]}
          />
        ) : null}
      </div>
      <ul className="space-y-2.5" aria-describedby={tableId}>
        {rows.map((r) => (
          <li key={r.key} className="group grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm" title={r.tooltip}>
            <span className="truncate text-text-soft">{r.label}</span>
            <span className="relative h-[10px] rounded-r-[4px] bg-transparent">
              <span
                className="absolute inset-y-0 left-0 rounded-r-[4px] transition-opacity group-hover:opacity-80"
                style={{
                  width: `${Math.max(r.value > 0 ? 2 : 0, (r.value / max) * 100)}%`,
                  background: legend && !r.highlight ? 'var(--chart-b)' : 'var(--chart-a)',
                }}
              />
            </span>
            <span className="figures min-w-[3.5rem] text-right text-text">
              {format(r.value)}
              {r.note ? <span className="ml-1 text-muted">{r.note}</span> : null}
            </span>
          </li>
        ))}
      </ul>
      <div className="sr-only">
        <table id={tableId}>
          <caption>{caption}</caption>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <th>{typeof r.label === 'string' ? r.label : r.key}</th>
                <td>{format(r.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

/** Proportion bar for correct vs incorrect on one problem. */
export function OutcomeBar({ correct, attempts }: { correct: number; attempts: number }) {
  const wrong = attempts - correct;
  const pc = attempts ? (correct / attempts) * 100 : 0;
  return (
    <div>
      <div
        className="flex h-2 w-full gap-[2px] overflow-hidden rounded-[4px] bg-rule"
        role="img"
        aria-label={`${correct} correct and ${wrong} incorrect`}
      >
        {correct > 0 && <span style={{ width: `${pc}%`, background: 'var(--chart-a)' }} />}
        {wrong > 0 && <span style={{ flex: 1, background: 'var(--chart-b)' }} />}
      </div>
      <div className="figures mt-2 flex justify-between text-xs text-text-soft">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px]" style={{ background: 'var(--chart-a)' }} /> {fmtInt(correct)} correct
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px]" style={{ background: 'var(--chart-b)' }} /> {fmtInt(wrong)} incorrect
        </span>
      </div>
    </div>
  );
}

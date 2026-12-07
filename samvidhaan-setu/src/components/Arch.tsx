import { useState } from 'react';
import { Link } from 'react-router-dom';

/** Nine Articles that most readers come looking for, set as the stones of a bridge. Headings come from the loaded Constitution data. */
const STONES = ['14', '15', '17', '19', '21', '22', '25', '32', '300A'];
const CX = 260, CY = 290, R_IN = 128, R_OUT = 226, STEP = 20, GAP = 1.1;
const pt = (r: number, deg: number) => { const a = (deg * Math.PI) / 180; return `${(CX + r * Math.cos(a)).toFixed(1)} ${(CY - r * Math.sin(a)).toFixed(1)}`; };

function stonePath(i: number) {
  const a0 = 180 - i * STEP - GAP, a1 = 180 - (i + 1) * STEP + GAP;
  const key = i === 4;
  const ro = key ? R_OUT + 22 : R_OUT, ri = key ? R_IN - 8 : R_IN;
  return `M ${pt(ro, a0)} A ${ro} ${ro} 0 0 1 ${pt(ro, a1)} L ${pt(ri, a1)} A ${ri} ${ri} 0 0 0 ${pt(ri, a0)} Z`;
}
function labelAt(i: number) {
  const mid = 180 - i * STEP - STEP / 2;
  const r = i === 4 ? (R_IN - 8 + R_OUT + 22) / 2 : (R_IN + R_OUT) / 2;
  const [x, y] = pt(r, mid).split(' ').map(Number);
  return { x, y: y + 5 };
}

export function Arch({ headings }: { headings?: Record<string, string | undefined> }) {
  const [active, setActive] = useState('21');
  const heading = headings?.[active];
  return (
    <figure className="arch">
      <svg viewBox="0 0 520 372" role="group" aria-label="A bridge built from nine Articles of the Constitution. Each stone links to its Article.">
        <rect className="pier" x={CX - R_OUT} y={CY} width={R_OUT - R_IN} height="42" />
        <rect className="pier" x={CX + R_IN} y={CY} width={R_OUT - R_IN} height="42" />
        <line className="ground" x1="8" x2="512" y1={CY + 42} y2={CY + 42} />
        <text className="bank" x={CX - (R_OUT + R_IN) / 2} y={CY + 64} textAnchor="middle">The Constitution</text>
        <text className="bank" x={CX + (R_OUT + R_IN) / 2} y={CY + 64} textAnchor="middle">Everyday life</text>
        {STONES.map((no, i) => {
          const { x, y } = labelAt(i);
          const key = i === 4;
          return (
            <Link key={no} to={`/constitution/article/${no}`} aria-label={`Article ${no}${headings?.[no] ? ': ' + headings[no] : ''}`}
              className={`stone${key ? ' key' : ''}${active === no ? ' on' : ''}`} style={{ ['--d' as string]: Math.min(i, STONES.length - 1 - i) }}
              onMouseEnter={() => setActive(no)} onFocus={() => setActive(no)}>
              <path d={stonePath(i)} />
              <text x={x} y={y} textAnchor="middle" fontSize={no.length > 3 ? 12 : 16}>{no}</text>
            </Link>
          );
        })}
      </svg>
      <figcaption aria-live="polite">
        <Link to={`/constitution/article/${active}`}><b>Article {active}</b>{heading ? `: ${heading}` : ''}</Link>
      </figcaption>
    </figure>
  );
}

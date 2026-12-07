/** Simple original line illustrations of crops. Decorative; the crop name is always shown as text. */
export function CropGlyph({ id, className }: { id: string; className?: string }) {
  const c = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const g: Record<string, React.ReactNode> = {
    wheat: <><path {...c} d="M32 58V20" />{[0, 1, 2, 3, 4].map((i) => <g key={i}><path {...c} d={`M32 ${24 + i * 6} q-9 -3 -11 -11`} /><path {...c} d={`M32 ${24 + i * 6} q9 -3 11 -11`} /></g>)}<path {...c} d="M32 20 V8" /></>,
    rice: <><path {...c} d="M20 58 C22 40 28 24 44 12" />{[0, 1, 2, 3, 4, 5].map((i) => <ellipse key={i} cx={30 + i * 3.2} cy={26 - i * 2.4 + (i % 2) * 6} rx="3" ry="5.4" transform={`rotate(35 ${30 + i * 3.2} ${26 - i * 2.4})`} {...c} />)}</>,
    maize: <><path {...c} d="M32 12 C22 22 22 44 32 54 C42 44 42 22 32 12Z" />{[0, 1, 2].map((i) => <path key={i} {...c} d={`M${25 + i * 2} ${22 + i * 8} h${14 - i * 4}`} />)}<path {...c} d="M32 54 C20 52 14 44 12 32 M32 54 C44 52 50 44 52 32" /></>,
    sugarcane: <>{[18, 32, 46].map((x, i) => <g key={x}><path {...c} d={`M${x} 58 V${10 + i * 4}`} />{[0, 1, 2, 3].map((j) => <path key={j} {...c} d={`M${x - 3} ${22 + j * 9 + i * 3} h6`} />)}</g>)}<path {...c} d="M32 14 q-12 -2 -18 6 M32 14 q12 -2 18 6" /></>,
    potato: <><ellipse {...c} cx="32" cy="36" rx="20" ry="14" transform="rotate(-18 32 36)" />{[[24, 34], [36, 40], [30, 28]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.4" fill="currentColor" />)}<path {...c} d="M32 22 V8 M32 14 q-8 -2 -10 -8 M32 14 q8 -2 10 -8" /></>,
    mustard: <><path {...c} d="M32 58V24 M32 36 L20 26 M32 44 L46 32 M32 28 L40 18" />{[[32, 18], [18, 22], [20, 26], [47, 29], [40, 14]].map(([x, y], i) => <g key={i}>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={x} cy={y - 3.2} rx="1.6" ry="2.8" transform={`rotate(${a} ${x} ${y})`} fill="currentColor" />)}</g>)}</>,
  };
  return <svg viewBox="0 0 64 64" role="img" aria-hidden className={className}>{g[id] ?? g.wheat}</svg>;
}

import type { Motif } from '@/data/types';

/** Deterministic pseudo-random generator so artwork is stable between builds. */
function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generated line artwork, one motif per project identity. Purely decorative
 * (aria-hidden); it never stands in for a real screenshot unless labelled.
 */
export function ProjectArt({
  motif,
  seed,
  accent,
  className,
}: {
  motif: Motif;
  seed: string;
  accent: string;
  className?: string;
}) {
  const r = rng(seed);
  const W = 800;
  const H = 600;
  const stroke = { fill: 'none', stroke: accent, strokeWidth: 1, vectorEffect: 'non-scaling-stroke' as const };
  const dim = { fill: 'none', stroke: 'currentColor', strokeWidth: 1, opacity: 0.18, vectorEffect: 'non-scaling-stroke' as const };
  let body: React.ReactNode = null;

  if (motif === 'orbit') {
    const cx = W * (0.4 + r() * 0.2);
    const cy = H * (0.4 + r() * 0.2);
    body = (
      <>
        {Array.from({ length: 7 }).map((_, i) => {
          const rx = 60 + i * 52;
          const ry = rx * (0.35 + r() * 0.5);
          const rot = -40 + i * 14 + r() * 10;
          return <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${rot} ${cx} ${cy})`} {...(i % 3 === 0 ? stroke : dim)} />;
        })}
        {Array.from({ length: 7 }).map((_, i) => {
          const a = r() * Math.PI * 2;
          const rx = 60 + i * 52;
          return <circle key={i} cx={cx + Math.cos(a) * rx * 0.9} cy={cy + Math.sin(a) * rx * 0.4} r={2 + r() * 3} fill={accent} />;
        })}
        <circle cx={cx} cy={cy} r={10} fill={accent} />
      </>
    );
  } else if (motif === 'contour') {
    const cx = W * (0.3 + r() * 0.4);
    const cy = H * (0.3 + r() * 0.4);
    body = (
      <>
        {Array.from({ length: 16 }).map((_, i) => {
          const base = 20 + i * 24;
          const pts = Array.from({ length: 48 }, (_, k) => {
            const t = (k / 48) * Math.PI * 2;
            const wob = 1 + 0.18 * Math.sin(t * 3 + i * 0.5 + r() * 0.1) + 0.1 * Math.cos(t * 5 + i);
            return [cx + Math.cos(t) * base * wob * 1.4, cy + Math.sin(t) * base * wob];
          });
          const d = pts.map((p, k) => `${k ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + 'Z';
          return <path key={i} d={d} {...(i % 4 === 0 ? stroke : dim)} />;
        })}
      </>
    );
  } else if (motif === 'blueprint') {
    body = (
      <>
        {Array.from({ length: 13 }).map((_, i) => (
          <line key={`v${i}`} x1={i * 66} y1={0} x2={i * 66} y2={H} {...dim} />
        ))}
        {Array.from({ length: 10 }).map((_, i) => (
          <line key={`h${i}`} x1={0} y1={i * 66} x2={W} y2={i * 66} {...dim} />
        ))}
        <rect x={132} y={132} width={330} height={198} {...stroke} />
        <circle cx={594} cy={231} r={88} {...stroke} />
        <circle cx={594} cy={231} r={44} {...dim} />
        <path d="M132 396 H330 L396 462 H594" {...stroke} />
        <path d="M132 132 L88 88 M462 330 l30 30" {...dim} />
        <line x1={132} y1={360} x2={462} y2={360} {...dim} />
        <path d="M132 352 v16 M462 352 v16" {...dim} />
        <path d="M526 231 h136 M594 163 v136" {...dim} />
      </>
    );
  } else if (motif === 'ledger') {
    body = (
      <>
        {Array.from({ length: 14 }).map((_, i) => {
          const w = 120 + r() * 380;
          return (
            <g key={i}>
              <line x1={60} y1={60 + i * 36} x2={740} y2={60 + i * 36} {...dim} />
              <rect x={80} y={44 + i * 36} width={w} height={8} fill={i % 5 === 2 ? accent : 'currentColor'} opacity={i % 5 === 2 ? 0.9 : 0.12} />
            </g>
          );
        })}
        <line x1={560} y1={40} x2={560} y2={560} {...stroke} />
      </>
    );
  } else if (motif === 'network') {
    const pts = Array.from({ length: 22 }, () => [60 + r() * 680, 50 + r() * 500] as const);
    body = (
      <>
        {pts.map((p, i) =>
          pts
            .slice(i + 1)
            .filter((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 190)
            .map((q, k) => <line key={`${i}-${k}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} {...(k % 3 === 0 ? stroke : dim)} />),
        )}
        {pts.map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r={i % 6 === 0 ? 6 : 3} fill={i % 6 === 0 ? accent : 'currentColor'} opacity={i % 6 === 0 ? 1 : 0.5} />
        ))}
      </>
    );
  } else if (motif === 'lattice') {
    body = (
      <>
        {Array.from({ length: 36 }).map((_, i) => {
          const t = i / 35;
          const y = 40 + t * 520;
          const a = Math.sin(t * Math.PI * 4 + r() * 0.01) * 150;
          const x1 = 400 + a;
          const x2 = 400 - a;
          return (
            <g key={i}>
              <line x1={x1} y1={y} x2={x2} y2={y} {...dim} />
              <circle cx={x1} cy={y} r={4} fill={accent} opacity={0.9} />
              <circle cx={x2} cy={y} r={4} fill="currentColor" opacity={0.45} />
            </g>
          );
        })}
        <path
          d={Array.from({ length: 80 }, (_, k) => {
            const t = k / 79;
            return `${k ? 'L' : 'M'}${(400 + Math.sin(t * Math.PI * 4) * 150).toFixed(1)},${(40 + t * 520).toFixed(1)}`;
          }).join(' ')}
          {...stroke}
        />
      </>
    );
  } else if (motif === 'signal') {
    const mk = (amp: number, off: number) =>
      Array.from({ length: 80 }, (_, k) => {
        const x = (k / 79) * W;
        const y = H / 2 + off + Math.sin(k * 0.22 + r() * 0.02) * amp + Math.sin(k * 0.07 + off) * amp * 1.4;
        return `${k ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
    body = (
      <>
        {Array.from({ length: 8 }).map((_, i) => (
          <line key={i} x1={0} y1={60 + i * 68} x2={W} y2={60 + i * 68} {...dim} />
        ))}
        <path d={mk(34, -90)} {...dim} />
        <path d={mk(46, 10)} {...stroke} strokeWidth={1.6} />
        <path d={mk(24, 110)} {...dim} />
        {Array.from({ length: 12 }).map((_, i) => {
          const h = 30 + r() * 140;
          return <rect key={i} x={60 + i * 58} y={H - 40 - h} width={20} height={h} fill={i === 8 ? accent : 'currentColor'} opacity={i === 8 ? 0.9 : 0.1} />;
        })}
      </>
    );
  } else {
    // route
    const pts = [
      [80, 480],
      [210, 360],
      [330, 400],
      [450, 240],
      [590, 270],
      [720, 110],
    ];
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ');
    body = (
      <>
        {Array.from({ length: 6 }).map((_, i) => (
          <line key={i} x1={80 + i * 128} y1={60} x2={80 + i * 128} y2={540} {...dim} />
        ))}
        <path d={d} {...stroke} strokeWidth={1.6} />
        <path d={`${d} L720,540 L80,540 Z`} fill={accent} opacity={0.06} />
        {pts.map((p, i) => (
          <g key={i}>
            <circle cx={p[0]} cy={p[1]} r={i === pts.length - 1 ? 9 : 5} fill={i === pts.length - 1 ? accent : 'var(--bg, #08080a)'} stroke={accent} strokeWidth={1.5} />
          </g>
        ))}
      </>
    );
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {body}
    </svg>
  );
}

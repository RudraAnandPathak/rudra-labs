import type { ComponentDef } from '../../registry/types';
import type { ComponentInstance } from '../../types/project';
import { bodySize, localPin } from '../../lib/geometry';
import { ledVf } from '../../registry/basic';
import type { ViewMode } from './editorStore';

const INK = '#cbd5e1', DIM = '#64748b', CYAN = '#22d3ee';
const LED_RGB: Record<string, string> = { red: '#ff4d4d', green: '#34f59a', blue: '#4d8dff', yellow: '#ffd24d', white: '#f8fafc' };
const BAND = ['#111', '#7b4a12', '#e03131', '#f08c00', '#fcc419', '#2f9e44', '#1971c2', '#9c36b5', '#868e96', '#f8f9fa'];

function bands(ohms: number) {
  if (!(ohms > 0)) return [BAND[0], BAND[0], BAND[0]];
  const exp = Math.floor(Math.log10(ohms)) - 1;
  const two = Math.round(ohms / Math.pow(10, exp));
  return [BAND[Math.floor(two / 10) % 10], BAND[two % 10], BAND[Math.min(Math.max(exp, 0), 9)]];
}

interface Props { def: ComponentDef; inst: ComponentInstance; view: ViewMode; brightness?: number; state?: string }

/** Draws the component body in its local (unrotated) frame. Pins are drawn by the canvas. */
export function SymbolBody({ def, inst, view, brightness = 0, state }: Props) {
  const { w, h } = bodySize(def);
  const s = def.symbol;
  const stroke = view === 'pcb' ? '#f1f5f9' : INK;
  const sw = view === 'pcb' ? 1.2 : 2;

  /* ---------- PCB: silkscreen outline + pads ---------- */
  if (view === 'pcb') {
    return (
      <g>
        <rect x={4} y={4} width={w - 8} height={h - 8} rx={3} fill="none" stroke={stroke} strokeWidth={sw} opacity={0.85} />
        <circle cx={10} cy={10} r={2} fill={stroke} />
        <text x={w / 2} y={h / 2 + 4} textAnchor="middle" fontSize={11} fontFamily="JetBrains Mono" fill={stroke} opacity={0.85}>{inst.ref}</text>
      </g>
    );
  }

  /* ---------- Breadboard (realistic) variants ---------- */
  if (view === 'breadboard') {
    if (s === 'resistor') {
      const [b1, b2, b3] = bands(Number(inst.props.resistance));
      return (<g><line x1={0} y1={20} x2={80} y2={20} stroke="#b8bec6" strokeWidth={3} /><rect x={20} y={11} width={40} height={18} rx={8} fill="#d9c49a" stroke="#8a7650" />
        {[b1, b2, b3].map((c, i) => <rect key={i} x={27 + i * 7} y={11} width={4} height={18} fill={c} />)}<rect x={51} y={11} width={4} height={18} fill="#c9a227" /></g>);
    }
    if (s === 'led') {
      const c = LED_RGB[String(inst.props.color)] ?? LED_RGB.red;
      return (<g><line x1={0} y1={20} x2={80} y2={20} stroke="#b8bec6" strokeWidth={3} />{brightness > 0.02 && <circle cx={40} cy={20} r={22} fill={c} opacity={Math.min(brightness, 1) * 0.35} />}<circle cx={40} cy={20} r={13} fill={c} opacity={0.35 + Math.min(brightness, 1) * 0.65} stroke="#fff4" /><text x={40} y={45} textAnchor="middle" fontSize={8} fill={DIM}>+ A   K −</text></g>);
    }
    if (s === 'capacitor') return (<g><line x1={0} y1={20} x2={80} y2={20} stroke="#b8bec6" strokeWidth={3} /><rect x={26} y={4} width={28} height={32} rx={6} fill="#1d4ed8" stroke="#93c5fd66" /><rect x={47} y={4} width={5} height={32} fill="#cbd5e1" opacity={0.8} /></g>);
    if (s === 'battery' || s === 'dcsource') return (<g><rect x={2} y={6} width={36} height={68} rx={5} fill={s === 'battery' ? '#262a30' : '#1e293b'} stroke="#475569" /><rect x={2} y={6} width={36} height={18} rx={5} fill={s === 'battery' ? '#f5b301' : '#22d3ee33'} /><text x={20} y={20} textAnchor="middle" fontSize={11} fontWeight={700} fill="#111">+</text><text x={20} y={52} textAnchor="middle" fontSize={10} fill={INK} fontFamily="JetBrains Mono">{String(inst.props.voltage ?? '')}V</text></g>);
    if (s === 'switch' || s === 'button') return (<g><line x1={0} y1={20} x2={80} y2={20} stroke="#b8bec6" strokeWidth={3} /><rect x={22} y={6} width={36} height={28} rx={4} fill="#1f2937" stroke="#475569" /><circle cx={40} cy={20} r={8} fill={inst.props.closed ? CYAN : '#4b5563'} /></g>);
    if (s === 'box') {
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={8} fill={def.color ?? '#1f5fa0'} stroke="#ffffff22" />
          <rect x={6} y={6} width={w - 12} height={h - 12} rx={6} fill="none" stroke="#ffffff14" />
          <text x={w / 2} y={22} textAnchor="middle" fontSize={11} fontWeight={600} fill="#fff" opacity={0.9}>{def.name.length > 22 ? `${def.name.slice(0, 21)}…` : def.name}</text>
          <PinLabels def={def} w={w} light />
        </g>
      );
    }
  }

  /* ---------- Schematic symbols ---------- */
  const lead = (x1: number, x2: number) => <line x1={x1} y1={20} x2={x2} y2={20} stroke={stroke} strokeWidth={sw} />;
  switch (s) {
    case 'resistor': return <g>{lead(0, 18)}<polyline points="18,20 22,12 30,28 38,12 46,28 54,12 62,28 66,20" fill="none" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />{lead(62, 80)}</g>;
    case 'ldr': return <g>{lead(0, 20)}<rect x={20} y={12} width={40} height={16} rx={2} fill="none" stroke={stroke} strokeWidth={sw} />{lead(60, 80)}<path d="M28 0 L36 8 M36 8 l-5 0 M36 8 l0 -5 M40 -2 L48 6 M48 6 l-5 0 M48 6 l0 -5" stroke={CYAN} strokeWidth={1.4} fill="none" /></g>;
    case 'fuse': return <g>{lead(0, 20)}<rect x={20} y={13} width={40} height={14} rx={7} fill="none" stroke={stroke} strokeWidth={sw} /><line x1={20} y1={20} x2={60} y2={20} stroke={stroke} strokeWidth={1} />{lead(60, 80)}</g>;
    case 'capacitor': return <g>{lead(0, 36)}<line x1={36} y1={6} x2={36} y2={34} stroke={stroke} strokeWidth={sw + 1} /><line x1={44} y1={6} x2={44} y2={34} stroke={stroke} strokeWidth={sw + 1} />{lead(44, 80)}<text x={30} y={10} fontSize={10} fill={DIM}>+</text></g>;
    case 'inductor': return <g>{lead(0, 16)}<path d="M16 20 a6 6 0 0 1 12 0 a6 6 0 0 1 12 0 a6 6 0 0 1 12 0 a6 6 0 0 1 12 0" fill="none" stroke={stroke} strokeWidth={sw} />{lead(64, 80)}</g>;
    case 'diode': case 'zener': case 'led': {
      const glow = s === 'led' ? LED_RGB[String(inst.props.color)] ?? LED_RGB.red : stroke;
      return (
        <g>
          {s === 'led' && brightness > 0.02 && <circle cx={40} cy={20} r={20} fill={glow} opacity={Math.min(brightness, 1) * 0.45} />}
          {lead(0, 30)}<path d="M30 8 L30 32 L50 20 Z" fill={s === 'led' ? `${glow}${brightness > 0.02 ? 'cc' : '33'}` : 'none'} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
          <path d={s === 'zener' ? 'M46 6 L50 8 L50 32 L54 34' : 'M50 8 L50 32'} stroke={stroke} strokeWidth={sw} fill="none" />{lead(50, 80)}
          {s === 'led' && <path d="M44 4 l6 -6 m0 0 l-4 0 m4 0 l0 4 M52 8 l6 -6 m0 0 l-4 0 m4 0 l0 4" stroke={glow} strokeWidth={1.4} fill="none" />}
          {s === 'led' && <text x={40} y={45} textAnchor="middle" fontSize={9} fill={DIM}>{String(inst.props.color)} · {ledVf(String(inst.props.color))} V</text>}
        </g>
      );
    }
    case 'switch': case 'button': {
      const closed = inst.props.closed === true;
      return (
        <g>{lead(0, 22)}<circle cx={24} cy={20} r={3} fill={stroke} /><circle cx={56} cy={20} r={3} fill={stroke} />{lead(58, 80)}
          {s === 'switch' ? <line x1={24} y1={20} x2={closed ? 56 : 52} y2={closed ? 20 : 4} stroke={closed ? CYAN : stroke} strokeWidth={sw + 0.5} strokeLinecap="round" />
            : <g><line x1={20} y1={closed ? 17 : 9} x2={60} y2={closed ? 17 : 9} stroke={closed ? CYAN : stroke} strokeWidth={sw + 0.5} /><line x1={40} y1={closed ? 17 : 9} x2={40} y2={0} stroke={stroke} strokeWidth={sw} /></g>}
        </g>
      );
    }
    case 'lamp': return <g>{lead(0, 26)}<circle cx={40} cy={20} r={14} fill={brightness > 0.05 ? '#fde68a55' : 'none'} stroke={stroke} strokeWidth={sw} /><path d="M30 10 L50 30 M50 10 L30 30" stroke={stroke} strokeWidth={1.5} />{lead(54, 80)}</g>;
    case 'motor': return <g>{lead(0, 26)}<circle cx={40} cy={20} r={14} fill="none" stroke={stroke} strokeWidth={sw} /><text x={40} y={25} textAnchor="middle" fontSize={14} fontWeight={600} fill={stroke}>M</text>{lead(54, 80)}</g>;
    case 'voltmeter': case 'ammeter': return <g>{lead(0, 26)}<circle cx={40} cy={20} r={14} fill="#22d3ee14" stroke={CYAN} strokeWidth={sw} /><text x={40} y={25} textAnchor="middle" fontSize={14} fontWeight={700} fill={CYAN}>{s === 'voltmeter' ? 'V' : 'A'}</text>{lead(54, 80)}</g>;
    case 'pot': {
      const pos = Math.min(Math.max(Number(inst.props.position ?? 50), 0), 100) / 100;
      return <g>{lead(0, 18)}<polyline points="18,20 22,12 30,28 38,12 46,28 54,12 62,28 66,20" fill="none" stroke={stroke} strokeWidth={sw} />{lead(62, 80)}<line x1={40} y1={40} x2={18 + pos * 44} y2={30} stroke={CYAN} strokeWidth={sw} /><path d={`M${18 + pos * 44} 28 l-4 6 l8 0 Z`} fill={CYAN} /></g>;
    }
    case 'battery': return <g><line x1={20} y1={0} x2={20} y2={30} stroke={stroke} strokeWidth={sw} /><line x1={4} y1={30} x2={36} y2={30} stroke={stroke} strokeWidth={sw + 1} /><line x1={11} y1={40} x2={29} y2={40} stroke={stroke} strokeWidth={sw + 2} /><line x1={4} y1={48} x2={36} y2={48} stroke={stroke} strokeWidth={sw + 1} /><line x1={11} y1={56} x2={29} y2={56} stroke={stroke} strokeWidth={sw + 2} /><line x1={20} y1={56} x2={20} y2={80} stroke={stroke} strokeWidth={sw} /><text x={34} y={24} fontSize={11} fill={DIM}>+</text></g>;
    case 'dcsource': case 'isource': return (
      <g><line x1={20} y1={0} x2={20} y2={24} stroke={stroke} strokeWidth={sw} /><circle cx={20} cy={40} r={16} fill="none" stroke={stroke} strokeWidth={sw} /><line x1={20} y1={56} x2={20} y2={80} stroke={stroke} strokeWidth={sw} />
        {s === 'dcsource' ? <><text x={20} y={36} textAnchor="middle" fontSize={12} fill={stroke}>+</text><text x={20} y={51} textAnchor="middle" fontSize={12} fill={stroke}>−</text></> : <path d="M20 50 L20 30 M20 30 l-5 6 M20 30 l5 6" stroke={stroke} strokeWidth={1.6} fill="none" />}</g>
    );
    case 'ground': return <g><line x1={20} y1={0} x2={20} y2={16} stroke={stroke} strokeWidth={sw} /><line x1={6} y1={16} x2={34} y2={16} stroke={stroke} strokeWidth={sw} /><line x1={11} y1={23} x2={29} y2={23} stroke={stroke} strokeWidth={sw} /><line x1={16} y1={30} x2={24} y2={30} stroke={stroke} strokeWidth={sw} /></g>;
    case 'gate': return <GateSymbol op={String(inst.props.op ?? def.id.replace('gate-', '').toUpperCase())} stroke={stroke} sw={sw} high={state === 'HIGH'} inputs={def.pins.filter((p) => p.side === 'left').length} />;
    case 'logic-input': {
      const hi = inst.props.high === true;
      return <g><rect x={2} y={4} width={58} height={32} rx={6} fill={hi ? '#22d3ee22' : '#0b0f14'} stroke={hi ? CYAN : stroke} strokeWidth={sw} /><text x={31} y={25} textAnchor="middle" fontSize={13} fontWeight={700} fontFamily="JetBrains Mono" fill={hi ? CYAN : DIM}>{hi ? '1' : '0'}</text><line x1={60} y1={20} x2={80} y2={20} stroke={stroke} strokeWidth={sw} /><line x1={40} y1={36} x2={40} y2={40} stroke={stroke} strokeWidth={sw} /></g>;
    }
    default: {
      const isBoard = def.category === 'Development Boards';
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={6} fill={isBoard ? '#0e1a24' : '#0f141b'} stroke={isBoard ? '#2a6f8f' : '#3a4757'} strokeWidth={1.5} />
          <rect x={0} y={0} width={w} height={26} rx={6} fill={isBoard ? '#12324a' : '#18212c'} />
          <text x={w / 2} y={17} textAnchor="middle" fontSize={11} fontWeight={600} fill={INK}>{def.name.length > 24 ? `${def.name.slice(0, 23)}…` : def.name}</text>
          <PinLabels def={def} w={w} />
        </g>
      );
    }
  }
}

function PinLabels({ def, w, light }: { def: ComponentDef; w: number; light?: boolean }) {
  return (
    <>
      {def.pins.map((p) => {
        const lp = localPin(def, p.id);
        const anchor = p.side === 'right' ? 'end' : p.side === 'left' ? 'start' : 'middle';
        const x = p.side === 'right' ? w - 6 : p.side === 'left' ? 6 : lp.x;
        const y = p.side === 'top' ? lp.y + 14 : p.side === 'bottom' ? lp.y - 6 : lp.y + 3.5;
        return <text key={p.id} x={x} y={y} textAnchor={anchor} fontSize={9} fontFamily="JetBrains Mono" fill={light ? '#ffffffcc' : p.kind === 'power' ? '#fca5a5' : p.kind === 'ground' ? '#94a3b8' : '#a5b4c8'}>{p.name}</text>;
      })}
    </>
  );
}

function GateSymbol({ op, stroke, sw, high, inputs }: { op: string; stroke: string; sw: number; high: boolean; inputs: number }) {
  const neg = op === 'NAND' || op === 'NOR' || op === 'XNOR' || op === 'NOT';
  const base = op.replace(/^N(?!OT)/, '').replace('XN', 'X');
  const body =
    op === 'NOT' ? 'M18 12 L18 48 L56 30 Z'
      : base === 'AND' ? 'M18 10 L40 10 A20 20 0 0 1 40 50 L18 50 Z'
        : 'M16 10 Q30 10 42 14 Q56 20 62 30 Q56 40 42 46 Q30 50 16 50 Q26 30 16 10 Z';
  const outX = neg ? (op === 'NOT' ? 62 : 68) : base === 'AND' ? 60 : 62;
  return (
    <g>
      {(inputs === 1 ? [30] : [20, 40]).map((y) => <line key={y} x1={0} y1={y} x2={base === 'AND' || op === 'NOT' ? 18 : 22} y2={y} stroke={stroke} strokeWidth={sw} />)}
      {base === 'XOR' && <path d="M10 10 Q20 30 10 50" fill="none" stroke={stroke} strokeWidth={sw} />}
      <path d={body} fill={high ? '#22d3ee18' : 'none'} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
      {neg && <circle cx={outX - 4} cy={30} r={4} fill="none" stroke={stroke} strokeWidth={sw} />}
      <line x1={outX} y1={30} x2={80} y2={30} stroke={high ? CYAN : stroke} strokeWidth={sw} />
      <text x={36} y={58} textAnchor="middle" fontSize={8} fill={DIM}>{op}</text>
    </g>
  );
}

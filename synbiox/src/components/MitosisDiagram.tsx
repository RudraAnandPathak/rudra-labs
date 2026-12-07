"use client";
import { motion } from "framer-motion";
import { useReducedMotion } from "@/lib/hooks";

export const PHASES = [
  { name: "Interphase", text: "The cell grows and copies its DNA (S phase). Chromatin is loosely packed inside an intact nucleus, so individual chromosomes are not visible." },
  { name: "Prophase", text: "Chromatin condenses into visible chromosomes, each made of two identical sister chromatids joined at the centromere. Centrosomes move apart and begin building the spindle." },
  { name: "Metaphase", text: "The nuclear envelope has broken down. Spindle microtubules attach to each chromosome's kinetochores and line the chromosomes up at the cell's equator (the metaphase plate)." },
  { name: "Anaphase", text: "Cohesin holding sister chromatids together is cleaved. The chromatids separate and are pulled to opposite poles of the cell." },
  { name: "Telophase and cytokinesis", text: "Nuclear envelopes re-form around each set of chromosomes, which begin to decondense. A contractile ring pinches the cytoplasm, producing two genetically identical daughter cells." },
];

const CHROMS = [
  { color: "#00D5FF", h: 34 },
  { color: "#00D5FF", h: 34 },
  { color: "#865DFF", h: 24 },
  { color: "#865DFF", h: 24 },
];

function pos(phase: number, i: number, sister: 0 | 1): { x: number; y: number; r: number } {
  const lane = -60 + i * 40;
  switch (phase) {
    case 0:
      return { x: 300 + Math.cos(i * 1.7 + sister) * 26, y: 170 + Math.sin(i * 2.3 + sister) * 22, r: i * 40 + sister * 20 };
    case 1:
      return { x: 268 + (i % 2) * 52 + sister * 7, y: 140 + Math.floor(i / 2) * 60, r: i * 25 - 20 };
    case 2:
      return { x: 296 + sister * 8, y: 170 + lane, r: 0 };
    case 3:
      return { x: sister ? 412 - Math.abs(lane) * 0.2 : 188 + Math.abs(lane) * 0.2, y: 170 + lane * 0.8, r: sister ? -12 : 12 };
    default:
      return { x: sister ? 440 + (i % 2) * 14 : 160 + (i % 2) * 14, y: 150 + Math.floor(i / 2) * 36, r: sister ? 20 : -20 };
  }
}

export function MitosisDiagram({ phase }: { phase: number }) {
  const reduced = useReducedMotion();
  const tr = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 60, damping: 16 };
  const twoCells = phase === 4;
  return (
    <svg viewBox="0 0 600 340" className="w-full h-auto" role="img" aria-label={`Illustration of ${PHASES[phase].name}`}>
      {twoCells ? (
        <>
          <motion.ellipse initial={false} animate={{ cx: 175, rx: 150 }} cy={170} ry={130} transition={tr} fill="rgba(0,213,255,0.05)" stroke="#2f4a7a" strokeWidth={2} />
          <motion.ellipse initial={false} animate={{ cx: 425, rx: 150 }} cy={170} ry={130} transition={tr} fill="rgba(0,213,255,0.05)" stroke="#2f4a7a" strokeWidth={2} />
          <circle cx={175} cy={170} r={62} fill="none" stroke="#865DFF" strokeDasharray="4 4" strokeOpacity={0.7} />
          <circle cx={425} cy={170} r={62} fill="none" stroke="#865DFF" strokeDasharray="4 4" strokeOpacity={0.7} />
        </>
      ) : (
        <motion.ellipse initial={false} animate={{ rx: phase === 3 ? 270 : 250 }} cx={300} cy={170} ry={140} transition={tr} fill="rgba(0,213,255,0.05)" stroke="#2f4a7a" strokeWidth={2} />
      )}
      {phase <= 1 && <circle cx={300} cy={170} r={phase === 0 ? 92 : 98} fill="rgba(134,93,255,0.06)" stroke="#865DFF" strokeOpacity={phase === 0 ? 0.8 : 0.3} strokeDasharray={phase === 1 ? "6 6" : undefined} />}
      {(phase === 2 || phase === 3) && (
        <g stroke="#8793A8" strokeOpacity={0.35}>
          {CHROMS.map((_, i) =>
            [0, 1].map((s) => {
              const p = pos(phase, i, s as 0 | 1);
              return <line key={`${i}-${s}`} x1={s ? 560 : 40} y1={170} x2={p.x} y2={p.y} />;
            }),
          )}
        </g>
      )}
      {phase >= 1 && !twoCells && (
        <>
          <motion.circle initial={false} animate={{ cx: phase === 1 ? 250 : 40 }} cy={170} r={7} fill="#ffb547" transition={tr} />
          <motion.circle initial={false} animate={{ cx: phase === 1 ? 350 : 560 }} cy={170} r={7} fill="#ffb547" transition={tr} />
        </>
      )}
      {CHROMS.map((c, i) =>
        ([0, 1] as const).map((s) => {
          const p = pos(phase, i, s);
          const condensed = phase >= 1 && phase <= 3;
          return (
            <motion.g key={`${i}-${s}`} initial={false} animate={{ x: p.x, y: p.y, rotate: p.r }} transition={tr}>
              <rect x={-4} y={-c.h / 2} width={8} height={c.h} rx={4} fill={c.color} opacity={condensed ? 0.95 : 0.45} />
            </motion.g>
          );
        }),
      )}
      {twoCells && <line x1={300} y1={60} x2={300} y2={280} stroke="#ff7a90" strokeDasharray="3 5" />}
    </svg>
  );
}

/** Original vector artwork. It is an illustration, not a photograph, and does not depict real buildings accurately. */
export function NtuIllustration() {
  return (
    <figure className="overflow-hidden rounded-[10px] border border-line">
      <svg viewBox="0 0 800 280" role="img" aria-label="Illustration of a green lakeside campus with low modern buildings, a round lecture hall and a walking path" className="block w-full">
        <defs><linearGradient id="ntu-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dbe6ff" /><stop offset="1" stopColor="#f4f0ff" /></linearGradient></defs>
        <rect width="800" height="280" fill="url(#ntu-sky)" />
        <circle cx="650" cy="62" r="26" fill="#fff6d6" />
        <path d="M0 190 Q120 150 240 185 T520 180 T800 175 V280 H0Z" fill="#b9dcc4" />
        <path d="M0 215 Q200 190 400 212 T800 205 V280 H0Z" fill="#8cc6a2" />
        <rect x="70" y="120" width="170" height="70" fill="#ffffff" stroke="#c9d3ee" /><rect x="70" y="106" width="170" height="14" fill="#5a73d6" />
        {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={82 + i * 26} y={134} width={14} height={40} fill="#c9d8ff" />)}
        <ellipse cx="400" cy="150" rx="82" ry="36" fill="#ffffff" stroke="#c9d3ee" /><ellipse cx="400" cy="134" rx="82" ry="22" fill="#7c5fd6" />
        <rect x="560" y="100" width="40" height="90" fill="#ffffff" stroke="#c9d3ee" /><rect x="610" y="124" width="100" height="66" fill="#eef1fb" stroke="#c9d3ee" />
        {[0, 1, 2].map((i) => <rect key={i} x={568} y={112 + i * 24} width={24} height={14} fill="#c9d8ff" />)}
        <path d="M0 240 Q300 205 520 232 T800 226" stroke="#f3e9c9" strokeWidth="14" fill="none" />
        {[120, 330, 520, 700].map((x) => <g key={x}><rect x={x - 2} y={196} width="4" height="18" fill="#6b5a45" /><circle cx={x} cy={190} r="14" fill="#4f9d6e" /></g>)}
      </svg>
      <figcaption className="border-t border-line bg-white px-3 py-2 text-xs text-muted">Illustration by EduRoute. It is not a photograph and does not show real NTU buildings.</figcaption>
    </figure>
  );
}
export interface PhotoSlot { src: string | null; alt: string; credit: string | null; licence: string | null; sourceUrl: string | null }
export function PhotoSlotCard({ slot }: { slot: PhotoSlot }) {
  if (!slot.src) return <div className="panel panel-pad text-sm text-muted">No licensed photograph has been added. Photos appear here only with a credit, a licence and a source link.</div>;
  return <figure><img src={slot.src} alt={slot.alt} className="w-full rounded-[8px]" /><figcaption className="mt-1 text-xs text-muted">{slot.credit ?? "Credit unavailable"} · {slot.licence ?? "Licence unavailable"}{slot.sourceUrl && <> · <a href={slot.sourceUrl} target="_blank" rel="noopener noreferrer">source</a></>}</figcaption></figure>;
}

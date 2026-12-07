"use client";
import { GitCompare, X } from "lucide-react";
import { useWorkspace, ws } from "@/lib/workspace";

export function CompareTray() {
  const w = useWorkspace();
  if (!w.compare.length) return null;
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 lg:left-[calc(50%+8rem)] z-40 w-[min(760px,calc(100vw-2rem))]">
      <div className="glass rounded-2xl px-4 py-3 flex flex-wrap items-center gap-3 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)]">
        <GitCompare size={18} className="text-cyan shrink-0" aria-hidden />
        <ul className="flex-1 flex flex-wrap gap-1.5 min-w-0" aria-label="Publications selected for comparison">
          {w.compare.map((p) => (
            <li key={p.id} className="flex items-center gap-1 max-w-[220px] rounded-full bg-white/6 border border-line pl-2.5 pr-1 py-0.5 text-xs">
              <span className="truncate" title={p.title}>
                {p.title}
              </span>
              <button onClick={() => ws.toggleCompare(p)} className="p-0.5 rounded-full hover:bg-white/10" aria-label={`Remove ${p.title} from comparison`}>
                <X size={12} />
              </button>
            </li>
          ))}
        </ul>
        <span className="text-xs text-muted tabular-nums">{w.compare.length}/5</span>
        <a
          href="/compare/"
          aria-disabled={w.compare.length < 2}
          className={`h-9 px-4 inline-flex items-center rounded-lg text-sm font-medium ${w.compare.length < 2 ? "bg-white/10 text-muted pointer-events-none" : "bg-cyan text-navy hover:bg-[#5fe6ff]"}`}
        >
          {w.compare.length < 2 ? "Select at least 2" : `Compare ${w.compare.length}`}
        </a>
      </div>
    </div>
  );
}

"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const Scene = dynamic(() => import("./hero-scene"), { ssr: false, loading: () => <HeroFallback /> });

export function HeroFallback() {
  return (
    <svg viewBox="0 0 400 460" className="w-full h-full" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${70 + i * 26} ${70 + i * 20}) rotate(${-6 + i * 3})`}>
          <rect width="190" height="270" rx="6" fill="#e9eefb" opacity={0.94 - i * 0.08} />
          {Array.from({ length: 11 }).map((_, k) => <rect key={k} x="18" y={34 + k * 20} width={k % 4 === 2 ? 130 : 110 - (k % 3) * 14} height={k % 4 === 2 ? 7 : 5} rx="2" fill={k % 4 === 2 ? "#f2b544" : "#28385c"} opacity={k % 4 === 2 ? 0.9 : 0.28} />)}
        </g>
      ))}
      <rect x="40" y="200" width="300" height="3" fill="#4f86ff" opacity="0.8" />
    </svg>
  );
}

/** The 3D scene loads only on wide screens with WebGL, and only after the page has painted. Everyone else gets the static picture. */
export function Hero3D() {
  const [mode, setMode] = useState<"static" | "3d">("static");
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; setReduced(rm);
    let gl = false; try { const c = document.createElement("canvas"); gl = !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { gl = false; }
    const wide = window.matchMedia("(min-width: 760px)").matches;
    if (!gl || !wide) return;
    const run = () => setMode("3d");
    const w = window as unknown as { requestIdleCallback?: (f: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(run); else setTimeout(run, 400);
  }, []);
  return <div className="w-full h-full">{mode === "3d" ? <Scene reduced={reduced} /> : <HeroFallback />}</div>;
}

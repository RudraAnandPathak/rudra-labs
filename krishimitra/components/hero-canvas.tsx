"use client";
import dynamic from "next/dynamic";
import { useWebGL, useIsNarrow, useReducedMotionPref } from "../lib/client/gfx";

const HeroScene = dynamic(() => import("./three/hero-scene"), { ssr: false, loading: () => null });

/** Static terraced-field illustration. Used when WebGL is missing, while the 3D scene loads, and as the base for reduced motion. */
export function HeroFallback() {
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#123c2d" /><stop offset="1" stopColor="#1f5a42" /></linearGradient>
        <pattern id="rows" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)"><rect width="14" height="14" fill="#5f9b4b" /><rect width="6" height="14" fill="#7db766" /></pattern>
      </defs>
      <rect width="800" height="500" fill="url(#sky)" />
      <circle cx="640" cy="120" r="34" fill="#ffe9a8" opacity="0.9" />
      <path d="M0 330 C140 290 260 320 400 295 C540 270 660 300 800 280 V500 H0Z" fill="#3f7a3f" />
      <path d="M0 380 C160 345 300 372 430 350 C570 328 690 352 800 338 V500 H0Z" fill="url(#rows)" />
      <path d="M0 440 C170 415 310 438 450 420 C590 402 700 420 800 410 V500 H0Z" fill="#8b6748" />
    </svg>
  );
}

export function HeroCanvas() {
  const gl = useWebGL();
  const narrow = useIsNarrow();
  const reduced = useReducedMotionPref();
  return (
    <div className="absolute inset-0" aria-hidden>
      <HeroFallback />
      {gl === "yes" && <div className="absolute inset-0"><HeroScene narrow={narrow} animate={!reduced} /></div>}
    </div>
  );
}

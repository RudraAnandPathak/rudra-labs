"use client";
import { useRef, type ReactNode } from "react";
import { useReducedMotionPref } from "../lib/client/gfx";

/** CSS 3D tilt that follows the pointer. Disabled for reduced motion; the card is fully usable without it. */
export function Tilt({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotionPref();
  const move = (e: React.PointerEvent) => {
    if (reduce || !ref.current || e.pointerType === "touch") return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.transform = `rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 11).toFixed(2)}deg)`;
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ""; };
  return (
    <div className="scene3d h-full">
      <div ref={ref} onPointerMove={move} onPointerLeave={leave} className={`card3d h-full ${className}`}>{children}</div>
    </div>
  );
}

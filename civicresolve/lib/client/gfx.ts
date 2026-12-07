"use client";
import { useEffect, useState } from "react";

export function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}
export function useReducedMotionPref(): boolean {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return r;
}
export function useIsNarrow(px = 768): boolean {
  const [n, setN] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(`(max-width:${px}px)`);
    setN(m.matches);
    const f = () => setN(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [px]);
  return n;
}
/** "pending" until the client has checked, then whether a 3D scene can run. */
export function useWebGL(): "pending" | "yes" | "no" {
  const [s, setS] = useState<"pending" | "yes" | "no">("pending");
  useEffect(() => setS(hasWebGL() ? "yes" : "no"), []);
  return s;
}

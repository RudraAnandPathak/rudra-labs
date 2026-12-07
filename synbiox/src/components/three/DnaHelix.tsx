"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

// Illustrative B-DNA proportions: ~10.5 base pairs per turn, 3.4 Å rise, ~20 Å diameter (scaled 1 unit = 10 Å).
const BP_PER_TURN = 10.5;
const RISE = 0.34;
const RADIUS = 1.0;
const PAIR_COLORS: Record<string, [string, string]> = {
  AT: ["#00D5FF", "#5b8cff"],
  TA: ["#5b8cff", "#00D5FF"],
  GC: ["#865DFF", "#e879f9"],
  CG: ["#e879f9", "#865DFF"],
};

export function seqToPairs(seq: string): string[] {
  const comp: Record<string, string> = { A: "T", T: "A", G: "C", C: "G" };
  return seq
    .toUpperCase()
    .replace(/[^ACGT]/g, "")
    .split("")
    .map((b) => b + comp[b]);
}

export function DnaHelix({ pairs, spin = 0.15, highlight = -1 }: { pairs: string[]; spin?: number; highlight?: number }) {
  const group = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (group.current && spin) group.current.rotation.y += dt * spin;
  });
  const geo = useMemo(() => {
    const n = pairs.length;
    const half = (n * RISE) / 2;
    const backboneA: THREE.Vector3[] = [];
    const backboneB: THREE.Vector3[] = [];
    const rungs: { a: THREE.Vector3; b: THREE.Vector3; mid: THREE.Vector3; colors: [string, string]; i: number }[] = [];
    // The minor-groove offset (~144° between strands) gives the characteristic major/minor groove look.
    const offset = (144 / 180) * Math.PI;
    for (let i = 0; i < n; i++) {
      const t = (i / BP_PER_TURN) * Math.PI * 2;
      const y = i * RISE - half;
      const a = new THREE.Vector3(Math.cos(t) * RADIUS, y, Math.sin(t) * RADIUS);
      const b = new THREE.Vector3(Math.cos(t + offset) * RADIUS, y, Math.sin(t + offset) * RADIUS);
      backboneA.push(a);
      backboneB.push(b);
      rungs.push({ a, b, mid: a.clone().lerp(b, 0.5), colors: PAIR_COLORS[pairs[i]] ?? ["#aab6cc", "#aab6cc"], i });
    }
    const curveA = new THREE.CatmullRomCurve3(backboneA);
    const curveB = new THREE.CatmullRomCurve3(backboneB);
    return {
      tubeA: new THREE.TubeGeometry(curveA, n * 6, 0.07, 8, false),
      tubeB: new THREE.TubeGeometry(curveB, n * 6, 0.07, 8, false),
      rungs,
    };
  }, [pairs]);

  return (
    <group ref={group} rotation={[0, 0, 0.35]}>
      <mesh geometry={geo.tubeA}>
        <meshStandardMaterial color="#cfe9ff" metalness={0.3} roughness={0.35} emissive="#0a3a55" emissiveIntensity={0.4} />
      </mesh>
      <mesh geometry={geo.tubeB}>
        <meshStandardMaterial color="#d9ccff" metalness={0.3} roughness={0.35} emissive="#2a1a5a" emissiveIntensity={0.4} />
      </mesh>
      {geo.rungs.map((r) => {
        const dir = r.b.clone().sub(r.a);
        const len = dir.length();
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        const aMid = r.a.clone().lerp(r.mid, 0.5);
        const bMid = r.b.clone().lerp(r.mid, 0.5);
        const lit = r.i === highlight;
        return (
          <group key={r.i}>
            <mesh position={aMid} quaternion={quat}>
              <cylinderGeometry args={[lit ? 0.07 : 0.045, lit ? 0.07 : 0.045, len / 2, 8]} />
              <meshStandardMaterial color={r.colors[0]} emissive={r.colors[0]} emissiveIntensity={lit ? 1.2 : 0.35} />
            </mesh>
            <mesh position={bMid} quaternion={quat}>
              <cylinderGeometry args={[lit ? 0.07 : 0.045, lit ? 0.07 : 0.045, len / 2, 8]} />
              <meshStandardMaterial color={r.colors[1]} emissive={r.colors[1]} emissiveIntensity={lit ? 1.2 : 0.35} />
            </mesh>
            <mesh position={r.a}>
              <sphereGeometry args={[0.11, 12, 12]} />
              <meshStandardMaterial color="#e8f6ff" emissive="#00D5FF" emissiveIntensity={0.25} />
            </mesh>
            <mesh position={r.b}>
              <sphereGeometry args={[0.11, 12, 12]} />
              <meshStandardMaterial color="#efe8ff" emissive="#865DFF" emissiveIntensity={0.25} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function Particles({ count = 220, radius = 9 }: { count?: number; radius?: number }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    // Deterministic pseudo-random so server and client agree.
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < count; i++) {
      const r = radius * (0.35 + rnd() * 0.65);
      const th = rnd() * Math.PI * 2;
      const ph = Math.acos(2 * rnd() - 1);
      arr[i * 3] = r * Math.sin(ph) * Math.cos(th);
      arr[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.6;
      arr[i * 3 + 2] = r * Math.cos(ph) - 3;
    }
    return arr;
  }, [count, radius]);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y -= dt * 0.02;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.05} color="#8fdcff" transparent opacity={0.55} sizeAttenuation depthWrite={false} />
    </points>
  );
}

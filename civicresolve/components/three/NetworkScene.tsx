"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export interface NetNode { id: string; label: string; count: number }

function Node({ n, pos, active, onPick, onHover }: { n: NetNode; pos: [number, number, number]; active: boolean; onPick: (id: string) => void; onHover: (id: string | null) => void }) {
  const ref = useRef<THREE.Mesh>(null);
  // drei's Html can drop the content of the very first label if it mounts in the same frame as the canvas; mount after.
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 60); return () => clearTimeout(t); }, []);
  useFrame((_, dt) => { if (ref.current) { const t = active ? 1.35 : 1; ref.current.scale.lerp(new THREE.Vector3(t, t, t), Math.min(1, dt * 8)); } });
  return (
    <group position={pos}>
      <mesh ref={ref} onClick={() => onPick(n.id)} onPointerOver={(e) => { e.stopPropagation(); onHover(n.id); document.body.style.cursor = "pointer"; }} onPointerOut={() => { onHover(null); document.body.style.cursor = ""; }}>
        <sphereGeometry args={[0.3, 32, 32]} />
        <meshStandardMaterial color={active ? "#48c6d9" : "#315eca"} emissive={active ? "#48c6d9" : "#315eca"} emissiveIntensity={active ? 0.9 : 0.45} metalness={0.3} roughness={0.35} />
      </mesh>
      {ready && <Html center position={[0, -0.7, 0]} style={{ pointerEvents: "none" }}>
        <span className={`whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-bold ${active ? "bg-cyan text-navy" : "bg-navy/80 text-white"}`}>{n.label} · {n.count}</span>
      </Html>}
    </group>
  );
}

/** A gentle sway rather than a full spin, so labels stay readable and never stack on each other. */
function Rig({ reduce, children }: { reduce: boolean; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame((s) => { if (g.current && !reduce) { g.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.35) * 0.4; g.current.rotation.x = Math.sin(s.clock.elapsedTime * 0.27) * 0.12; } });
  return <group ref={g}>{children}</group>;
}

export default function NetworkScene({ nodes, reduce, onPick }: { nodes: NetNode[]; reduce: boolean; onPick: (id: string) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  const R = 2.7;
  const pts = nodes.map((_, i) => { const a = (i / nodes.length) * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * R * 1.25, Math.sin(a) * R * 0.78, Math.sin(i * 2.1 + 1) * 0.7] as [number, number, number]; });
  return (
    <Canvas dpr={[1, 1.6]} camera={{ position: [0, 0, 10.2], fov: 40 }} frameloop={reduce ? "demand" : "always"} aria-hidden>
      <ambientLight intensity={0.8} />
      <pointLight position={[0, 4, 4]} intensity={30} color="#9db9ff" />
      <Rig reduce={reduce}>
        <mesh><icosahedronGeometry args={[0.6, 1]} /><meshStandardMaterial color="#101b35" emissive="#548bff" emissiveIntensity={0.6} wireframe /></mesh>
        {pts.map((p, i) => <Line key={nodes[i].id} points={[[0, 0, 0], p]} color={hover === nodes[i].id ? "#48c6d9" : "#548bff"} lineWidth={hover === nodes[i].id ? 2.4 : 1} transparent opacity={0.7} />)}
        {nodes.map((n, i) => <Node key={n.id} n={n} pos={pts[i]} active={hover === n.id} onPick={onPick} onHover={setHover} />)}
      </Rig>
    </Canvas>
  );
}

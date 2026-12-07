"use client";
import { useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

export interface ScenePlot { id: string; name: string; hectares: number; color: string }

function layout(plots: ScenePlot[]) {
  const sizes = plots.map((p) => Math.max(0.8, Math.sqrt(p.hectares) * 3.2));
  const rowW = 9;
  let x = 0, z = 0, rowH = 0;
  const out: { x: number; z: number; w: number }[] = [];
  sizes.forEach((w) => {
    if (x + w > rowW && x > 0) { x = 0; z += rowH + 0.5; rowH = 0; }
    out.push({ x: x + w / 2, z: z + w / 2, w });
    x += w + 0.5;
    rowH = Math.max(rowH, w);
  });
  const maxX = Math.max(...out.map((o) => o.x + o.w / 2), 1);
  const maxZ = Math.max(...out.map((o) => o.z + o.w / 2), 1);
  return { items: out.map((o) => ({ ...o, x: o.x - maxX / 2, z: o.z - maxZ / 2 })), span: Math.max(maxX, maxZ) };
}

function Plots({ plots, selected, onSelect, auto }: { plots: ScenePlot[]; selected: string | null; onSelect: (id: string) => void; auto: boolean }) {
  const group = useRef<THREE.Group>(null);
  const drag = useRef<{ x: number; rot: number } | null>(null);
  const [rot, setRot] = useState(0.5);
  const { items } = useMemo(() => layout(plots), [plots]);
  useFrame((_, d) => { if (group.current) { if (auto && !drag.current) setRot((r) => r + d * 0.12); group.current.rotation.y = rot; } });
  return (
    <group ref={group}
      onPointerDown={(e) => { drag.current = { x: e.clientX, rot }; }}
      onPointerMove={(e) => { if (drag.current) setRot(drag.current.rot + (e.clientX - drag.current.x) * 0.01); }}
      onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }}>
      <mesh position={[0, -0.12, 0]} receiveShadow><boxGeometry args={[14, 0.2, 14]} /><meshStandardMaterial color="#e9dcc7" /></mesh>
      {plots.map((p, i) => {
        const it = items[i];
        const sel = p.id === selected;
        return (
          <mesh key={p.id} position={[it.x, sel ? 0.3 : 0.1, it.z]} onClick={(e) => { e.stopPropagation(); onSelect(p.id); }}>
            <boxGeometry args={[it.w, sel ? 0.7 : 0.3, it.w]} />
            <meshStandardMaterial color={p.color} emissive={sel ? "#ffffff" : "#000000"} emissiveIntensity={sel ? 0.18 : 0} roughness={0.85} />
          </mesh>
        );
      })}
    </group>
  );
}

export default function FarmScene({ plots, selected, onSelect, auto }: { plots: ScenePlot[]; selected: string | null; onSelect: (id: string) => void; auto: boolean }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 40, position: [0, 11, 13] }} onCreated={({ camera }) => camera.lookAt(0, 0, 0)} frameloop={auto ? "always" : "demand"} aria-hidden>
      <color attach="background" args={["#f1ede0"]} />
      <hemisphereLight args={["#ffffff", "#8b6748", 1]} />
      <directionalLight position={[5, 10, 6]} intensity={1.6} />
      <Plots plots={plots} selected={selected} onSelect={onSelect} auto={auto} />
    </Canvas>
  );
}

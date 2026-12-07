"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

/** A deterministic low-poly city. No data in it is meaningful; it is atmosphere. */
function seeded(i: number) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

function City({ reduce, mouse }: { reduce: boolean; mouse: React.MutableRefObject<{ x: number; y: number }> }) {
  const group = useRef<THREE.Group>(null);
  const towers = useMemo(() => {
    const out: { x: number; z: number; h: number; w: number; hue: number }[] = [];
    for (let gx = -7; gx <= 7; gx++) for (let gz = -7; gz <= 7; gz++) {
      const i = (gx + 8) * 31 + (gz + 8);
      if (seeded(i) < 0.28 || (Math.abs(gx) < 1 && Math.abs(gz) < 1)) continue;
      const d = Math.hypot(gx, gz);
      out.push({ x: gx * 1.25, z: gz * 1.25, h: 0.4 + seeded(i + 9) * 2.6 * Math.max(0.35, 1 - d / 11), w: 0.55 + seeded(i + 3) * 0.3, hue: seeded(i + 5) });
    }
    return out;
  }, []);
  useFrame((s, dt) => {
    if (!group.current) return;
    const g = group.current;
    if (!reduce) g.rotation.y += dt * 0.07;
    g.position.x += ((mouse.current.x * 0.5) - g.position.x) * 0.05;
  });
  return (
    <group ref={group} rotation={[0, 0.6, 0]} position={[2.2, -1.4, 0]}>
      <gridHelper args={[22, 22, "#315eca", "#1a2a50"]} position={[0, -0.01, 0]} />
      {towers.map((t, i) => (
        <mesh key={i} position={[t.x, t.h / 2, t.z]}>
          <boxGeometry args={[t.w, t.h, t.w]} />
          <meshStandardMaterial color={t.hue > 0.82 ? "#48c6d9" : "#1d315f"} emissive={t.hue > 0.82 ? "#48c6d9" : "#315eca"} emissiveIntensity={t.hue > 0.82 ? 0.55 : 0.08} roughness={0.5} metalness={0.2} />
        </mesh>
      ))}
      <mesh position={[0, 1.6, 0]}>
        <octahedronGeometry args={[0.55]} />
        <meshStandardMaterial color="#548bff" emissive="#548bff" emissiveIntensity={0.9} />
      </mesh>
      <mesh position={[0, 0.8, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 1.6]} />
        <meshBasicMaterial color="#48c6d9" />
      </mesh>
    </group>
  );
}

export default function CityScene({ reduce }: { reduce: boolean }) {
  const mouse = useRef({ x: 0, y: 0 });
  return (
    <div className="absolute inset-0" onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); mouse.current = { x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 }; }}>
      <Canvas dpr={[1, 1.6]} camera={{ position: [0, 9, 18], fov: 32, near: 0.5 }} onCreated={({ camera }) => camera.lookAt(0, 0, 0)} frameloop={reduce ? "demand" : "always"} gl={{ antialias: true, powerPreference: "low-power" }} aria-hidden>
        <fog attach="fog" args={["#101b35", 16, 36]} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[6, 9, 4]} intensity={2.2} color="#9db9ff" />
        <pointLight position={[0, 3, 0]} intensity={14} color="#48c6d9" distance={9} />
        <City reduce={reduce} mouse={mouse} />
      </Canvas>
    </div>
  );
}

"use client";
import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

const PAGES = 7;
/** Draws one fictional "tender page": grey text bars, a few of them marked as the clauses a bidder cares about. */
function pageTexture(seed: number): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 320; c.height = 452;
  const g = c.getContext("2d")!;
  g.fillStyle = "#e9eefb"; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#0a1428"; g.fillRect(28, 30, 150, 12);
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 20; i++) {
    const y = 66 + i * 18; const w = 150 + rnd() * 110; const hot = i % 7 === 3;
    g.fillStyle = hot ? "rgba(242,181,68,0.9)" : "rgba(40,56,92,0.28)"; g.fillRect(28, y, hot ? w : w * 0.9, hot ? 8 : 5);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function Stack({ reduced }: { reduced: boolean }) {
  const group = useRef<THREE.Group>(null);
  const scan = useRef<THREE.Mesh>(null);
  const tabs = useRef<THREE.Mesh[]>([]);
  const tex = useMemo(() => Array.from({ length: PAGES }, (_, i) => pageTexture(i + 1)), []);
  const pointer = useRef({ x: 0, y: 0 });

  useFrame((state, dt) => {
    const t = reduced ? 1.2 : state.clock.elapsedTime;
    pointer.current.x += (state.pointer.x - pointer.current.x) * Math.min(1, dt * 3);
    pointer.current.y += (state.pointer.y - pointer.current.y) * Math.min(1, dt * 3);
    if (group.current) { group.current.rotation.y = -0.55 + pointer.current.x * 0.25 + Math.sin(t * 0.25) * 0.05; group.current.rotation.x = 0.16 - pointer.current.y * 0.1; }
    const phase = (t * 0.22) % 1;
    const y = THREE.MathUtils.lerp(1.9, -1.9, phase);
    if (scan.current) { scan.current.position.y = y; (scan.current.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.4 * Math.sin(phase * Math.PI); }
    tabs.current.forEach((m, i) => { if (!m) return; const ty = 1.1 - i * 0.62; const lit = y < ty + 0.1; const k = lit ? 1 : 0; (m.material as THREE.MeshBasicMaterial).opacity += (k - (m.material as THREE.MeshBasicMaterial).opacity) * Math.min(1, dt * 6); m.scale.x += ((lit ? 1 : 0.2) - m.scale.x) * Math.min(1, dt * 6); });
  });

  return (
    <group ref={group}>
      {tex.map((t, i) => (
        <mesh key={i} position={[(i - PAGES / 2) * 0.17, -i * 0.02, -i * 0.42 + 1]} rotation={[0, 0, (i - 3) * 0.012]}>
          <planeGeometry args={[2.3, 3.25]} />
          <meshStandardMaterial map={t} roughness={0.9} metalness={0} transparent opacity={i === PAGES - 1 ? 1 : 0.94} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <mesh ref={scan} position={[-0.3, 0, 1.2]}>
        <planeGeometry args={[3.1, 0.05]} /><meshBasicMaterial color="#4f86ff" transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} ref={(m) => { if (m) tabs.current[i] = m; }} position={[1.62, 1.1 - i * 0.62, 1.25]}>
          <boxGeometry args={[0.46, 0.14, 0.03]} /><meshBasicMaterial color="#f2b544" transparent opacity={0} />
        </mesh>
      ))}
    </group>
  );
}

export default function HeroScene({ reduced }: { reduced: boolean }) {
  return (
    <Canvas dpr={[1, 1.6]} camera={{ position: [0, 0.2, 6.4], fov: 38 }} gl={{ antialias: true, alpha: true, powerPreference: "low-power" }} frameloop={reduced ? "demand" : "always"} aria-hidden>
      <ambientLight intensity={1.1} />
      <directionalLight position={[3, 4, 5]} intensity={1.4} color="#cfe0ff" />
      <pointLight position={[-3, -1, 3]} intensity={18} color="#2f6bff" />
      <Stack reduced={reduced} />
    </Canvas>
  );
}

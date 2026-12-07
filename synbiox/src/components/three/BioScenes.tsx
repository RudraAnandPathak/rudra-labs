"use client";
import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { DnaHelix, seqToPairs } from "./DnaHelix";
import { CELL_PARTS, NEURON_PARTS, type CellPart, type NeuronPart } from "./parts";

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.45} />
      <pointLight position={[8, 8, 10]} intensity={80} color="#ffffff" />
      <pointLight position={[-8, -5, 6]} intensity={40} color="#865DFF" />
    </>
  );
}

function Tag({ position, text, active }: { position: [number, number, number]; text: string; active: boolean }) {
  return (
    <Html position={position} center distanceFactor={14} zIndexRange={[10, 0]}>
      <span className={`whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] border ${active ? "bg-cyan text-navy border-cyan" : "bg-navy/80 text-soft border-line"}`}>{text}</span>
    </Html>
  );
}

// ---------------- DNA ----------------
export function DnaScene({ sequence, highlight, reduced }: { sequence: string; highlight: number; reduced: boolean }) {
  const pairs = useMemo(() => seqToPairs(sequence), [sequence]);
  return (
    <Canvas camera={{ position: [0, 0, 13], fov: 42 }} dpr={[1, 1.75]} frameloop={reduced ? "demand" : "always"}>
      <Lights />
      <DnaHelix pairs={pairs} spin={reduced ? 0 : 0.12} highlight={highlight} />
      <OrbitControls enablePan={false} minDistance={5} maxDistance={24} />
    </Canvas>
  );
}

// ---------------- Cell ----------------
function Glow({ active, color, children, ...rest }: { active: boolean; color: string; children: React.ReactNode } & Record<string, unknown>) {
  return (
    <mesh {...rest}>
      {children}
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 0.9 : 0.15} roughness={0.5} transparent opacity={active ? 1 : 0.85} />
    </mesh>
  );
}

function Cell({ active, onPick, reduced }: { active: CellPart | null; onPick: (p: CellPart) => void; reduced: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (g.current && !reduced) g.current.rotation.y += dt * 0.05;
  });
  const layout = useMemo(() => {
    const r = rng(11);
    const mito = Array.from({ length: 7 }, () => {
      const th = r() * Math.PI * 2;
      const rad = 3.4 + r() * 0.9;
      return { pos: [Math.cos(th) * rad, (r() - 0.5) * 2.6, Math.sin(th) * rad] as [number, number, number], rot: [r() * 3, r() * 3, r() * 3] as [number, number, number] };
    });
    const lyso = Array.from({ length: 6 }, () => {
      const th = r() * Math.PI * 2;
      return [Math.cos(th) * 3.9, (r() - 0.5) * 3, Math.sin(th) * 3.9] as [number, number, number];
    });
    const ribo = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) {
      const th = r() * Math.PI * 2;
      const ph = Math.acos(2 * r() - 1);
      const rad = 2.4 + r() * 2.4;
      ribo[i * 3] = rad * Math.sin(ph) * Math.cos(th);
      ribo[i * 3 + 1] = rad * Math.cos(ph) * 0.75;
      ribo[i * 3 + 2] = rad * Math.sin(ph) * Math.sin(th);
    }
    return { mito, lyso, ribo };
  }, []);
  const pick = (p: CellPart) => (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onPick(p);
  };
  return (
    <group ref={g}>
      <mesh onClick={pick("membrane")} scale={[1, 0.78, 1]}>
        <sphereGeometry args={[5.2, 64, 48]} />
        <meshPhysicalMaterial color="#00D5FF" transparent opacity={active === "membrane" ? 0.22 : 0.08} roughness={0.15} transmission={0.4} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <Glow active={active === "nucleus"} color="#865DFF" onClick={pick("nucleus")}>
        <sphereGeometry args={[1.9, 48, 32]} />
      </Glow>
      <Glow active={active === "nucleolus"} color="#e879f9" position={[0.5, 0.4, 1.45]} onClick={pick("nucleolus")}>
        <sphereGeometry args={[0.55, 24, 16]} />
      </Glow>
      {layout.mito.map((m, i) => (
        <Glow key={i} active={active === "mitochondria"} color="#ffb547" position={m.pos} rotation={m.rot} onClick={pick("mitochondria")}>
          <capsuleGeometry args={[0.28, 0.9, 6, 12]} />
        </Glow>
      ))}
      {[0, 1, 2].map((i) => (
        <Glow key={i} active={active === "er"} color="#3ddc97" rotation={[Math.PI / 2, 0, i * 0.5]} onClick={pick("er")}>
          <torusGeometry args={[2.35 + i * 0.32, 0.07, 8, 64, Math.PI * 1.3]} />
        </Glow>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <Glow key={i} active={active === "golgi"} color="#ff7a90" position={[-3.1, 0.6 + i * 0.22, -1.2]} rotation={[Math.PI / 2, 0, 0.4]} onClick={pick("golgi")}>
          <torusGeometry args={[0.75 - i * 0.08, 0.06, 6, 32, Math.PI]} />
        </Glow>
      ))}
      {layout.lyso.map((p, i) => (
        <Glow key={i} active={active === "lysosome"} color="#5b8cff" position={p} onClick={pick("lysosome")}>
          <sphereGeometry args={[0.25, 16, 12]} />
        </Glow>
      ))}
      <points onClick={pick("ribosomes")}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[layout.ribo, 3]} />
        </bufferGeometry>
        <pointsMaterial size={active === "ribosomes" ? 0.12 : 0.06} color={active === "ribosomes" ? "#00D5FF" : "#9fb3d1"} />
      </points>
      {active && <Tag position={[0, 4.6, 0]} text={CELL_PARTS[active].label} active />}
    </group>
  );
}

export function CellScene({ active, onPick, reduced }: { active: CellPart | null; onPick: (p: CellPart) => void; reduced: boolean }) {
  return (
    <Canvas camera={{ position: [0, 3, 13], fov: 45 }} dpr={[1, 1.75]} frameloop={reduced ? "demand" : "always"}>
      <Lights />
      <Cell active={active} onPick={onPick} reduced={reduced} />
      <OrbitControls enablePan={false} minDistance={6} maxDistance={24} />
    </Canvas>
  );
}

// ---------------- Neuron ----------------
function branch(start: THREE.Vector3, dir: THREE.Vector3, len: number, depth: number, r: () => number, out: THREE.Vector3[][]) {
  const end = start.clone().add(dir.clone().multiplyScalar(len));
  const mid = start.clone().lerp(end, 0.5).add(new THREE.Vector3((r() - 0.5) * 0.4, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4));
  out.push([start, mid, end]);
  if (depth <= 0) return;
  for (let k = 0; k < 2; k++) {
    const nd = dir.clone().add(new THREE.Vector3((r() - 0.5) * 1.1, (r() - 0.5) * 1.1, (r() - 0.5) * 1.1)).normalize();
    branch(end, nd, len * 0.68, depth - 1, r, out);
  }
}

function Neuron({ active, onPick, firing, reduced }: { active: NeuronPart | null; onPick: (p: NeuronPart) => void; firing: boolean; reduced: boolean }) {
  const pulse = useRef<THREE.Mesh>(null);
  const t = useRef(0);
  const AXON_START = -1.2;
  const AXON_END = 9;
  const { dendrites, terminals } = useMemo(() => {
    const r = rng(5);
    const d: THREE.Vector3[][] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const dir = new THREE.Vector3(-0.6 + Math.cos(ang) * 0.2, Math.sin(ang), Math.cos(ang) * 0.8).normalize();
      branch(dir.clone().multiplyScalar(0.9).add(new THREE.Vector3(-1.6, 0, 0)), dir, 1.6, 2, r, d);
    }
    const tt: THREE.Vector3[][] = [];
    for (let i = 0; i < 5; i++) {
      const dir = new THREE.Vector3(1, (r() - 0.5) * 1.4, (r() - 0.5) * 1.4).normalize();
      branch(new THREE.Vector3(AXON_END, 0, 0), dir, 0.9, 1, r, tt);
    }
    return { dendrites: d, terminals: tt };
  }, []);
  useFrame((_, dt) => {
    if (!pulse.current) return;
    if (firing && !reduced) {
      t.current = (t.current + dt * 0.5) % 1;
      pulse.current.visible = true;
      pulse.current.position.x = AXON_START + (AXON_END - AXON_START) * t.current;
    } else pulse.current.visible = false;
  });
  const tube = (pts: THREE.Vector3[], rad: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, rad, 6, false);
  const mat = (part: NeuronPart, color: string) => <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active === part ? 0.9 : 0.18} roughness={0.5} />;
  const pick = (p: NeuronPart) => (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onPick(p);
  };
  const myelin = [0, 1, 2, 3, 4].map((i) => AXON_START + 1.0 + i * 1.95);
  return (
    <group position={[-3, 0, 0]}>
      {dendrites.map((pts, i) => (
        <mesh key={i} geometry={tube(pts, 0.09 * Math.max(0.35, 1 - i * 0.01))} onClick={pick("dendrites")}>
          {mat("dendrites", "#5b8cff")}
        </mesh>
      ))}
      <mesh position={[-1.6, 0, 0]} onClick={pick("soma")}>
        <sphereGeometry args={[1.0, 32, 24]} />
        {mat("soma", "#865DFF")}
      </mesh>
      <mesh position={[-0.55, 0, 0]} rotation={[0, 0, Math.PI / 2]} onClick={pick("hillock")}>
        <coneGeometry args={[0.45, 0.9, 24]} />
        {mat("hillock", "#e879f9")}
      </mesh>
      <mesh position={[(AXON_START + AXON_END) / 2 + 0.6, 0, 0]} rotation={[0, 0, Math.PI / 2]} onClick={pick("axon")}>
        <cylinderGeometry args={[0.1, 0.1, AXON_END - AXON_START, 12]} />
        {mat("axon", "#cfe9ff")}
      </mesh>
      {myelin.map((x, i) => (
        <mesh key={i} position={[x + 0.6, 0, 0]} rotation={[0, 0, Math.PI / 2]} onClick={pick("myelin")}>
          <capsuleGeometry args={[0.3, 1.25, 6, 16]} />
          {mat("myelin", "#ffb547")}
        </mesh>
      ))}
      {myelin.slice(0, -1).map((x, i) => (
        <mesh key={i} position={[x + 0.6 + 0.98, 0, 0]} onClick={pick("nodes")}>
          <sphereGeometry args={[active === "nodes" ? 0.2 : 0.13, 12, 8]} />
          {mat("nodes", "#3ddc97")}
        </mesh>
      ))}
      {terminals.map((pts, i) => (
        <group key={i}>
          <mesh geometry={tube(pts, 0.06)} onClick={pick("terminals")}>
            {mat("terminals", "#ff7a90")}
          </mesh>
          <mesh position={pts[2]} onClick={pick("terminals")}>
            <sphereGeometry args={[0.16, 12, 8]} />
            {mat("terminals", "#ff7a90")}
          </mesh>
        </group>
      ))}
      <mesh ref={pulse} visible={false}>
        <sphereGeometry args={[0.32, 16, 12]} />
        <meshBasicMaterial color="#00D5FF" transparent opacity={0.85} />
      </mesh>
      {active && <Tag position={[2, 2.4, 0]} text={NEURON_PARTS[active].label} active />}
    </group>
  );
}

export function NeuronScene({ active, onPick, firing, reduced }: { active: NeuronPart | null; onPick: (p: NeuronPart) => void; firing: boolean; reduced: boolean }) {
  return (
    <Canvas camera={{ position: [0, 2, 14], fov: 45 }} dpr={[1, 1.75]} frameloop={reduced && !firing ? "demand" : "always"}>
      <Lights />
      <Neuron active={active} onPick={onPick} firing={firing} reduced={reduced} />
      <OrbitControls enablePan={false} minDistance={5} maxDistance={26} />
    </Canvas>
  );
}

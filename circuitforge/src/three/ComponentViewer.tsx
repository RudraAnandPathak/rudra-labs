import { Canvas } from '@react-three/fiber';
import { OrbitControls, ContactShadows, RoundedBox } from '@react-three/drei';
import { useMemo } from 'react';
import type { ComponentDef } from '../registry/types';

const GOLD = '#d4af37', BLACK = '#15171a', SILVER = '#c7ccd1';

function Leads({ xs, y = -0.35, len = 0.7 }: { xs: number[]; y?: number; len?: number }) {
  return <>{xs.map((x, i) => <mesh key={i} position={[x, y - len / 2, 0]}><cylinderGeometry args={[0.025, 0.025, len, 8]} /><meshStandardMaterial color={SILVER} metalness={0.9} roughness={0.3} /></mesh>)}</>;
}

function Header({ n, z, len }: { n: number; z: number; len: number }) {
  const count = Math.min(n, 26);
  const pitch = len / Math.max(count, 1);
  return (
    <group position={[0, 0.12, z]}>
      <mesh><boxGeometry args={[len, 0.16, 0.18]} /><meshStandardMaterial color={BLACK} roughness={0.8} /></mesh>
      {Array.from({ length: count }, (_, i) => (
        <mesh key={i} position={[-len / 2 + pitch * (i + 0.5), 0.12, 0]}><boxGeometry args={[0.05, 0.22, 0.05]} /><meshStandardMaterial color={GOLD} metalness={1} roughness={0.25} /></mesh>
      ))}
    </group>
  );
}

const RES_BANDS = ['#111', '#7b4a12', '#d22', '#f80', '#ee2', '#2a2', '#22d', '#a3d', '#888', '#eee'];
function bandsFor(ohms: number): string[] {
  if (!(ohms > 0)) return [RES_BANDS[1], RES_BANDS[0], RES_BANDS[2]];
  const exp = Math.floor(Math.log10(ohms)) - 1;
  const two = Math.round(ohms / Math.pow(10, exp));
  const d1 = Math.floor(two / 10) % 10, d2 = two % 10;
  return [RES_BANDS[d1], RES_BANDS[d2], RES_BANDS[Math.min(Math.max(exp, 0), 9)]];
}

function Model({ def, props }: { def: ComponentDef; props?: Record<string, unknown> }) {
  const color = def.color ?? '#1f5fa0';
  const left = def.pins.filter((p) => p.side === 'left').length, right = def.pins.filter((p) => p.side === 'right').length;
  switch (def.model3d) {
    case 'board': {
      const len = Math.max(3.2, Math.max(left, right) * 0.18 + 0.6), wid = def.id.includes('nano') || def.id.includes('xiao') || def.id.includes('c3') ? 1.3 : 2.2;
      const esp = def.tags.includes('esp32') || def.tags.includes('esp8266');
      return (
        <group>
          <RoundedBox args={[len, 0.1, wid]} radius={0.04}><meshStandardMaterial color={color} roughness={0.55} /></RoundedBox>
          <Header n={left} z={-wid / 2 + 0.15} len={len - 0.4} />
          <Header n={right} z={wid / 2 - 0.15} len={len - 0.4} />
          {esp ? (
            <mesh position={[len * 0.18, 0.15, 0]}><boxGeometry args={[1.2, 0.18, Math.min(1.1, wid - 0.5)]} /><meshStandardMaterial color={SILVER} metalness={0.95} roughness={0.25} /></mesh>
          ) : (
            <mesh position={[0.2, 0.11, 0]}><boxGeometry args={[0.9, 0.12, 0.45]} /><meshStandardMaterial color={BLACK} roughness={0.4} /></mesh>
          )}
          <mesh position={[-len / 2 + 0.25, 0.16, 0]}><boxGeometry args={[0.45, 0.22, 0.4]} /><meshStandardMaterial color={SILVER} metalness={0.9} roughness={0.3} /></mesh>
          <mesh position={[-len / 2 + 0.9, 0.1, wid / 2 - 0.5]}><boxGeometry args={[0.16, 0.08, 0.1]} /><meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={1.4} /></mesh>
        </group>
      );
    }
    case 'module': case 'dome': case 'ultrasonic': case 'display': {
      const len = Math.max(1.6, def.pins.length * 0.12 + 0.8), wid = def.model3d === 'display' ? 1.6 : 1.2;
      return (
        <group>
          <RoundedBox args={[len, 0.08, wid]} radius={0.03}><meshStandardMaterial color={color} roughness={0.6} /></RoundedBox>
          <Header n={def.pins.length} z={wid / 2 - 0.12} len={Math.min(len - 0.3, def.pins.length * 0.13)} />
          {def.model3d === 'dome' && <mesh position={[0, 0.05, -0.1]}><sphereGeometry args={[0.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#f4f4f4" roughness={0.6} transmission={0.2} /></mesh>}
          {def.model3d === 'ultrasonic' && [-0.5, 0.5].map((x) => <group key={x} position={[x, 0.25, -0.1]}><mesh><cylinderGeometry args={[0.36, 0.36, 0.45, 32]} /><meshStandardMaterial color={SILVER} metalness={0.9} roughness={0.35} /></mesh><mesh position={[0, 0.23, 0]}><cylinderGeometry args={[0.3, 0.3, 0.02, 32]} /><meshStandardMaterial color="#333" /></mesh></group>)}
          {def.model3d === 'display' && <mesh position={[0, 0.08, -0.1]}><boxGeometry args={[len * 0.78, 0.06, wid * 0.62]} /><meshStandardMaterial color="#0a1220" emissive="#1e3a5f" emissiveIntensity={0.6} roughness={0.15} /></mesh>}
          {def.model3d === 'module' && <mesh position={[0, 0.14, -0.1]}><boxGeometry args={[Math.min(0.8, len * 0.45), 0.2, 0.6]} /><meshStandardMaterial color={def.id.startsWith('dht') ? '#f2f2f2' : BLACK} roughness={0.5} /></mesh>}
        </group>
      );
    }
    case 'ic': return (
      <group>
        <mesh position={[0, 0.15, 0]}><boxGeometry args={[1.2, 0.3, 0.6]} /><meshStandardMaterial color={BLACK} roughness={0.5} /></mesh>
        {[-0.33, 0.33].map((z) => Array.from({ length: 4 }, (_, i) => <mesh key={`${z}${i}`} position={[-0.45 + i * 0.3, -0.05, z]}><boxGeometry args={[0.06, 0.35, 0.04]} /><meshStandardMaterial color={SILVER} metalness={0.9} /></mesh>))}
      </group>
    );
    case 'resistor': {
      const bands = def.id === 'resistor' ? bandsFor(Number(props?.resistance ?? 220)) : [];
      return (
        <group rotation={[0, 0, Math.PI / 2]}>
          <mesh><capsuleGeometry args={[0.18, 0.7, 8, 24]} /><meshStandardMaterial color={def.id === 'resistor' ? '#d8c39a' : def.color ?? '#222'} roughness={0.6} /></mesh>
          {bands.map((c, i) => <mesh key={i} position={[0, -0.25 + i * 0.17, 0]}><cylinderGeometry args={[0.19, 0.19, 0.07, 24]} /><meshStandardMaterial color={c} /></mesh>)}
          <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.19, 0.19, 0.07, 24]} /><meshStandardMaterial color={GOLD} metalness={0.8} /></mesh>
          {[-1, 1].map((s) => <mesh key={s} position={[0, s * 0.85, 0]}><cylinderGeometry args={[0.025, 0.025, 0.7, 8]} /><meshStandardMaterial color={SILVER} metalness={0.9} /></mesh>)}
        </group>
      );
    }
    case 'capacitor': return (
      <group>
        <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.35, 0.35, 0.9, 32]} /><meshStandardMaterial color="#1d4ed8" roughness={0.4} /></mesh>
        <mesh position={[0.3, 0.45, 0]}><boxGeometry args={[0.1, 0.88, 0.2]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
        <Leads xs={[-0.12, 0.12]} y={0} />
      </group>
    );
    case 'led': {
      const c = def.id === 'led' ? ({ red: '#ff3b3b', green: '#22ff88', blue: '#3b82ff', yellow: '#ffd23b', white: '#ffffff' } as Record<string, string>)[String(props?.color ?? 'red')] ?? '#ff3b3b' : def.color ?? '#d8a24a';
      return (
        <group>
          <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.25, 0.27, 0.5, 32]} /><meshPhysicalMaterial color={c} transmission={0.5} roughness={0.15} emissive={c} emissiveIntensity={0.35} /></mesh>
          <mesh position={[0, 0.6, 0]}><sphereGeometry args={[0.25, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color={c} transmission={0.5} roughness={0.15} emissive={c} emissiveIntensity={0.35} /></mesh>
          <Leads xs={[-0.1, 0.1]} y={0.1} len={0.9} />
        </group>
      );
    }
    case 'servo': return (
      <group>
        <RoundedBox args={[1.2, 1.1, 0.6]} radius={0.05} position={[0, 0.55, 0]}><meshStandardMaterial color={color} roughness={0.5} /></RoundedBox>
        <mesh position={[0, 0.55, 0]}><boxGeometry args={[1.6, 0.08, 0.6]} /><meshStandardMaterial color={color} /></mesh>
        <mesh position={[-0.3, 1.2, 0]}><cylinderGeometry args={[0.12, 0.12, 0.2, 24]} /><meshStandardMaterial color="#eee" /></mesh>
        <mesh position={[-0.05, 1.32, 0]}><boxGeometry args={[0.8, 0.05, 0.12]} /><meshStandardMaterial color="#f8f8f8" /></mesh>
      </group>
    );
    case 'motor': return (
      <group rotation={[0, 0, Math.PI / 2]}>
        <mesh><cylinderGeometry args={[0.5, 0.5, 1.1, 40]} /><meshStandardMaterial color={def.color ?? SILVER} metalness={0.7} roughness={0.35} /></mesh>
        <mesh position={[0, 0.75, 0]}><cylinderGeometry args={[0.05, 0.05, 0.5, 12]} /><meshStandardMaterial color={SILVER} metalness={1} /></mesh>
      </group>
    );
    case 'battery': return (
      <group rotation={[0, 0, Math.PI / 2]}>
        <mesh><cylinderGeometry args={[0.35, 0.35, 1.6, 32]} /><meshStandardMaterial color={def.color ?? '#2b2b2b'} roughness={0.4} /></mesh>
        <mesh position={[0, 0.55, 0]}><cylinderGeometry args={[0.36, 0.36, 0.5, 32]} /><meshStandardMaterial color="#f5b301" /></mesh>
        <mesh position={[0, 0.85, 0]}><cylinderGeometry args={[0.1, 0.1, 0.1, 16]} /><meshStandardMaterial color={SILVER} metalness={1} /></mesh>
      </group>
    );
    case 'button': return (
      <group>
        <mesh position={[0, 0.1, 0]}><boxGeometry args={[0.7, 0.2, 0.7]} /><meshStandardMaterial color={BLACK} /></mesh>
        <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.2, 0.2, 0.25, 24]} /><meshStandardMaterial color={def.id === 'potentiometer' ? '#3b82f6' : '#333'} /></mesh>
      </group>
    );
    case 'cylinder': return <mesh position={[0, 0.4, 0]}><cylinderGeometry args={[0.3, 0.3, 0.8, 32]} /><meshStandardMaterial color={def.color ?? '#999'} metalness={0.4} roughness={0.4} /></mesh>;
    default: return <mesh><octahedronGeometry args={[0.5]} /><meshStandardMaterial color="#22d3ee" wireframe /></mesh>;
  }
}

export default function ComponentViewer({ def, props, autoRotate = true, height = 280 }: { def: ComponentDef; props?: Record<string, unknown>; autoRotate?: boolean; height?: number }) {
  const cam = useMemo<[number, number, number]>(() => (def.model3d === 'board' ? [3, 3, 3.6] : [2.2, 2, 2.6]), [def.model3d]);
  return (
    <div style={{ height }} className="relative w-full" aria-label={`3D view of ${def.name}`} role="img">
      <Canvas camera={{ position: cam, fov: 40 }} dpr={[1, 2]} gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <color attach="background" args={['#0b0f14']} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[4, 6, 3]} intensity={1.6} />
        <pointLight position={[-4, 2, -3]} intensity={18} color="#22d3ee" />
        <group position={[0, 0, 0]}><Model def={def} props={props} /></group>
        <ContactShadows position={[0, -0.9, 0]} opacity={0.5} scale={8} blur={2.4} far={3} />
        <gridHelper args={[10, 20, '#1d2631', '#141b24']} position={[0, -0.9, 0]} />
        <OrbitControls autoRotate={autoRotate} autoRotateSpeed={1.2} enablePan={false} minDistance={1.5} maxDistance={9} />
      </Canvas>
    </div>
  );
}

'use client';

import { Html } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { UniverseGraph } from '@/lib/registry-core';

/**
 * The hero's 3D element is the real portfolio graph: every node is a project
 * or a domain from the registry. Hover a node to read it, click to open it.
 */

function Stars({ count = 700 }: { count?: number }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    let seed = 20240611;
    const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < count; i++) {
      const r = 14 + rand() * 22;
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
      pos[i * 3 + 2] = r * Math.cos(ph);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, [count]);
  return (
    <points geometry={geo}>
      <pointsMaterial size={0.045} color="#b7bac4" transparent opacity={0.55} sizeAttenuation depthWrite={false} />
    </points>
  );
}

function Graph({
  graph,
  reduce,
  onSelect,
}: {
  graph: UniverseGraph;
  reduce: boolean;
  onSelect: (kind: 'project' | 'domain', ref: string) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const target = useRef({ x: 0, y: 0 });
  const [hover, setHover] = useState<string | null>(null);

  const lines = useMemo(() => {
    const byId = new Map(graph.nodes.map((n) => [n.id, n]));
    const pts: number[] = [];
    for (const e of graph.edges) {
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      if (!a || !b) continue;
      pts.push(...a.position, ...b.position);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [graph]);

  useFrame((state, dt) => {
    if (!group.current) return;
    target.current.x = state.pointer.y * 0.25;
    target.current.y = state.pointer.x * 0.5;
    if (!reduce) group.current.rotation.y += dt * 0.07;
    group.current.rotation.x += (target.current.x - group.current.rotation.x) * Math.min(1, dt * 2);
  });

  return (
    <group ref={group}>
      <lineSegments geometry={lines}>
        <lineBasicMaterial color="#8b8fa0" transparent opacity={0.22} />
      </lineSegments>
      {graph.nodes.map((n) => {
        const active = hover === n.id;
        return (
          <group key={n.id} position={n.position}>
            <mesh
              onPointerOver={(e) => {
                e.stopPropagation();
                setHover(n.id);
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                setHover(null);
                document.body.style.cursor = '';
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(n.kind, n.ref);
              }}
            >
              {n.kind === 'project' ? <sphereGeometry args={[n.size * (active ? 1.5 : 1), 24, 24]} /> : <octahedronGeometry args={[n.size * (active ? 1.6 : 1.1)]} />}
              <meshBasicMaterial color={n.color} wireframe={n.kind === 'domain'} />
            </mesh>
            {n.kind === 'project' && (
              <mesh>
                <sphereGeometry args={[n.size * 2.4, 16, 16]} />
                <meshBasicMaterial color={n.color} transparent opacity={active ? 0.22 : 0.07} depthWrite={false} />
              </mesh>
            )}
            {(active || (n.kind === 'project' && n.size > 0.22)) && (
              <Html center distanceFactor={9} position={[0, n.size + 0.38, 0]} style={{ pointerEvents: 'none' }}>
                <span
                  style={{
                    whiteSpace: 'nowrap',
                    fontFamily: 'var(--font-display)',
                    fontSize: active ? 15 : 12,
                    letterSpacing: '-0.02em',
                    color: active ? '#fff' : 'rgba(236,232,223,0.6)',
                    textShadow: '0 1px 8px #000',
                  }}
                >
                  {n.label}
                </span>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}

export default function HeroScene({
  graph,
  reduce,
  onSelect,
}: {
  graph: UniverseGraph;
  reduce: boolean;
  onSelect: (kind: 'project' | 'domain', ref: string) => void;
}) {
  return (
    <Canvas
      dpr={[1, 1.6]}
      camera={{ position: [0, 0, 13.5], fov: 42 }}
      frameloop={reduce ? 'demand' : 'always'}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      style={{ background: 'transparent' }}
    >
      <Stars />
      <Graph graph={graph} reduce={reduce} onSelect={onSelect} />
    </Canvas>
  );
}

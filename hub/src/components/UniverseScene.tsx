'use client';

import { Html, OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import type { UniverseGraph } from '@/lib/registry-core';

export default function UniverseScene({
  graph,
  selected,
  onSelect,
  reduce,
}: {
  graph: UniverseGraph;
  selected: string | null;
  onSelect: (id: string | null) => void;
  reduce: boolean;
}) {
  const byId = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph]);
  const related = useMemo(() => new Set(selected ? byId.get(selected)?.links ?? [] : []), [selected, byId]);

  const lines = useMemo(() => {
    const dim: number[] = [];
    const hot: number[] = [];
    for (const e of graph.edges) {
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      if (!a || !b) continue;
      (selected && (e.from === selected || e.to === selected) ? hot : dim).push(...a.position, ...b.position);
    }
    const mk = (arr: number[]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      return g;
    };
    return { dim: mk(dim), hot: mk(hot) };
  }, [graph, byId, selected]);

  return (
    <Canvas dpr={[1, 1.6]} camera={{ position: [0, 0, 15], fov: 45 }} frameloop={reduce ? 'demand' : 'always'} onPointerMissed={() => onSelect(null)} gl={{ antialias: true, powerPreference: 'high-performance' }}>
      <color attach="background" args={['#08080a']} />
      <OrbitControls enablePan={false} enableDamping minDistance={6} maxDistance={26} autoRotate={!reduce && !selected} autoRotateSpeed={0.5} />
      <lineSegments geometry={lines.dim}><lineBasicMaterial color="#8b8fa0" transparent opacity={0.18} /></lineSegments>
      <lineSegments geometry={lines.hot}><lineBasicMaterial color="#ffffff" transparent opacity={0.8} /></lineSegments>
      {graph.nodes.map((n) => {
        const isSel = selected === n.id;
        const dimmed = !!selected && !isSel && !related.has(n.id);
        return (
          <group key={n.id} position={n.position}>
            <mesh
              onClick={(e) => { e.stopPropagation(); onSelect(n.id); }}
              onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
              onPointerOut={() => { document.body.style.cursor = ''; }}
            >
              {n.kind === 'project' ? <sphereGeometry args={[n.size * (isSel ? 1.5 : 1), 24, 24]} /> : <octahedronGeometry args={[n.size * (isSel ? 1.4 : 1.1)]} />}
              <meshBasicMaterial color={n.color} wireframe={n.kind === 'domain'} transparent opacity={dimmed ? 0.2 : 1} />
            </mesh>
            {(isSel || related.has(n.id) || (!selected && n.kind === 'project' && n.size > 0.22)) && (
              <Html center distanceFactor={10} position={[0, n.size + 0.4, 0]} style={{ pointerEvents: 'none' }}>
                <span style={{ whiteSpace: 'nowrap', fontFamily: 'var(--font-display)', fontSize: isSel ? 16 : 12, letterSpacing: '-0.02em', color: isSel ? '#fff' : 'rgba(236,232,223,0.65)', textShadow: '0 1px 8px #000' }}>{n.label}</span>
              </Html>
            )}
          </group>
        );
      })}
    </Canvas>
  );
}

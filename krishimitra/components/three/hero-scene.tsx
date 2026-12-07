"use client";
import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

const height = (x: number, z: number) => Math.sin(x * 0.32) * 0.35 + Math.cos(z * 0.41) * 0.28 + Math.sin((x + z) * 0.18) * 0.5 - z * 0.06;

function Terrain() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(34, 22, 68, 44);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const colors: number[] = [];
    const lo = new THREE.Color("#7a5a3d"), hi = new THREE.Color("#3f7a3f"), mid = new THREE.Color("#8b6748");
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = height(x, z);
      pos.setY(i, h);
      const t = THREE.MathUtils.clamp((h + 1) / 2, 0, 1);
      const c = new THREE.Color().copy(lo).lerp(mid, Math.min(1, t * 1.6)).lerp(hi, Math.max(0, t - 0.45) * 1.8);
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  return <mesh geometry={geo}><meshStandardMaterial vertexColors roughness={1} flatShading /></mesh>;
}

function Crops({ count, animate }: { count: number; animate: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const base = useMemo(() => {
    const items: { x: number; y: number; z: number; s: number; ph: number }[] = [];
    const rows = Math.round(Math.sqrt(count / 1.6));
    const perRow = Math.round(count / rows);
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < perRow; i++) {
        const x = -9 + (i / perRow) * 18 + (r % 2) * 0.1;
        const z = -4.5 + (r / rows) * 9;
        items.push({ x, z, y: height(x, z), s: 0.75 + ((i * 7 + r * 13) % 10) / 25, ph: (i + r) * 0.7 });
      }
    }
    return items;
  }, [count]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colors = useMemo(() => {
    const pal = ["#83b96b", "#6fae5a", "#9ccb7e", "#5e9e4a"].map((c) => new THREE.Color(c));
    return base.map((_, i) => pal[i % pal.length]);
  }, [base]);
  const place = (t: number) => {
    const m = ref.current;
    if (!m) return;
    base.forEach((b, i) => {
      dummy.position.set(b.x, b.y + 0.28 * b.s, b.z);
      dummy.rotation.set(0, 0, Math.sin(t * 1.2 + b.ph) * 0.12);
      dummy.scale.set(b.s, b.s, b.s);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, colors[i]);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  };
  useFrame(({ clock }) => { if (animate) place(clock.elapsedTime); });
  return (
    <instancedMesh ref={(m) => { ref.current = m; if (m) place(0); }} args={[undefined, undefined, base.length]}>
      <coneGeometry args={[0.085, 0.4, 4]} />
      <meshStandardMaterial roughness={0.9} />
    </instancedMesh>
  );
}

function Rig({ animate }: { animate: boolean }) {
  useFrame(({ camera, clock }) => {
    const t = animate ? clock.elapsedTime : 0;
    camera.position.x = 5 + Math.sin(t * 0.08) * 1.4;
    camera.position.y = 6.2;
    camera.position.z = 11;
    camera.lookAt(2.2, 0.4, 0);
  });
  return null;
}

export default function HeroScene({ narrow, animate }: { narrow: boolean; animate: boolean }) {
  return (
    <Canvas dpr={narrow ? 1 : [1, 1.6]} frameloop={animate ? "always" : "demand"} camera={{ fov: 42, position: [5, 6.2, 11] }} gl={{ antialias: !narrow, powerPreference: "low-power" }} aria-hidden>
      <color attach="background" args={["#123c2d"]} />
      <fog attach="fog" args={["#123c2d", 12, 30]} />
      <hemisphereLight args={["#e9f3e3", "#3a2c1f", 0.9]} />
      <directionalLight position={[6, 9, 4]} intensity={1.7} color="#fff3d6" />
      <mesh position={[9, 6.5, -9]}><sphereGeometry args={[1.1, 24, 24]} /><meshBasicMaterial color="#ffe9a8" /></mesh>
      <Terrain />
      <Crops count={narrow ? 260 : 900} animate={animate} />
      <Rig animate={animate} />
    </Canvas>
  );
}

"use client";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useMemo } from "react";
import { DnaHelix, Particles, seqToPairs } from "./DnaHelix";
import { useReducedMotion } from "@/lib/hooks";

// First 30 coding bases of human HBB (beta-globin), shown as an illustrative double helix.
const HBB_START = "ATGGTGCATCTGACTCCTGAGGAGAAGTCT";

export default function HeroScene() {
  const reduced = useReducedMotion();
  const pairs = useMemo(() => seqToPairs(HBB_START), []);
  return (
    <Canvas camera={{ position: [0, 0, 11], fov: 42 }} dpr={[1, 1.75]} gl={{ antialias: true, alpha: true, powerPreference: "low-power" }} frameloop={reduced ? "demand" : "always"}>
      <ambientLight intensity={0.35} />
      <pointLight position={[6, 6, 8]} intensity={60} color="#00D5FF" />
      <pointLight position={[-6, -4, 6]} intensity={45} color="#865DFF" />
      <DnaHelix pairs={pairs} spin={reduced ? 0 : 0.18} />
      {!reduced && <Particles count={260} />}
      <OrbitControls enableZoom={false} enablePan={false} rotateSpeed={0.6} autoRotate={false} />
    </Canvas>
  );
}

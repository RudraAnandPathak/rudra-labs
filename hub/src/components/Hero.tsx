'use client';

import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import type { UniverseGraph } from '@/lib/registry-core';
import { useWebGL } from './webgl';

const HeroScene = dynamic(() => import('./HeroScene'), { ssr: false });

export function Hero({ graph }: { graph: UniverseGraph }) {
  const reduce = !!useReducedMotion();
  const router = useRouter();
  const ref = useRef<HTMLElement>(null);
  const gl = useWebGL();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const titleY = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [0, -120]);
  const sceneY = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [0, 140]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  const select = (kind: 'project' | 'domain', id: string) => router.push(kind === 'project' ? `/work/${id}/` : `/domains/#${id}`);

  return (
    <section ref={ref} className="relative isolate min-h-[100svh] overflow-hidden">
      {/* atmospheric light */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-20" style={{ background: 'radial-gradient(60% 55% at 78% 38%, rgba(124,92,255,0.18), transparent 70%), radial-gradient(40% 40% at 12% 90%, rgba(95,208,222,0.07), transparent 70%)' }} />

      {/* animated geometry */}
      <svg aria-hidden className="pointer-events-none absolute -right-[18vw] top-[6vh] -z-10 h-[88vh] w-[88vh] text-bone/20" viewBox="0 0 400 400" fill="none" stroke="currentColor" strokeWidth="0.6">
        <g style={{ transformOrigin: '200px 200px', animation: reduce ? undefined : 'spin-slow 120s linear infinite' }}>
          <circle cx="200" cy="200" r="190" />
          <circle cx="200" cy="200" r="140" strokeDasharray="2 6" />
          <ellipse cx="200" cy="200" rx="190" ry="70" />
          <ellipse cx="200" cy="200" rx="190" ry="70" transform="rotate(60 200 200)" />
          <ellipse cx="200" cy="200" rx="190" ry="70" transform="rotate(120 200 200)" />
        </g>
        <circle cx="200" cy="200" r="90" strokeOpacity="0.5" />
      </svg>

      {/* 3D constellation of the real portfolio graph */}
      <motion.div style={{ y: sceneY, opacity: fade }} className="absolute inset-0 -z-10">
        {gl ? (
          <div className="h-full w-full" role="img" aria-label="Interactive constellation of Rudra Labs projects and domains. Drag the pointer to tilt it, click a node to open it. The Work page lists every project.">
            <HeroScene graph={graph} reduce={reduce} onSelect={select} />
          </div>
        ) : null}
      </motion.div>

      <div className="mx-auto flex min-h-[100svh] max-w-[1600px] flex-col justify-end px-5 pb-16 pt-32 md:px-10">
        <motion.div style={{ y: titleY }} className="pointer-events-none">
          <p className="eyebrow mb-6 flex items-center gap-3">
            <span className="inline-block h-px w-10 bg-current opacity-50" />
            An independent technology initiative
          </p>
          <h1 className="display text-[clamp(4.4rem,15.5vw,17rem)] leading-[0.8] tracking-[-0.06em]">
            <span className="block overflow-hidden pb-[0.05em]">
              <motion.span className="block" initial={reduce ? false : { y: '105%' }} animate={{ y: 0 }} transition={{ duration: 1.3, ease: [0.16, 1, 0.3, 1] }}>
                RUDRA
              </motion.span>
            </span>
            <span className="block overflow-hidden pb-[0.05em]">
              <motion.span className="block" initial={reduce ? false : { y: '105%' }} animate={{ y: 0 }} transition={{ duration: 1.3, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}>
                LABS<span className="text-violet">.</span>
              </motion.span>
            </span>
          </h1>
        </motion.div>

        <div className="mt-10 grid items-end gap-8 md:grid-cols-[1.1fr_1fr] md:gap-16">
          <div>
            <motion.p
              className="display text-[clamp(1.5rem,3.2vw,2.8rem)] leading-[1.02] tracking-[-0.035em]"
              initial={reduce ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, duration: 1, ease: [0.16, 1, 0.3, 1] }}
            >
              Technology Without Boundaries.
            </motion.p>
          </div>
          <motion.div initial={reduce ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85, duration: 1, ease: [0.16, 1, 0.3, 1] }}>
            <p className="max-w-md text-[1.02rem] text-silver">
              We build intelligent products, explore emerging technologies and engineer digital experiences that turn ambitious ideas into reality.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/work/" className="btn btn-solid">
                Explore Our Work <span aria-hidden>→</span>
              </Link>
              <Link href="/about/" className="btn btn-ghost">
                Discover Rudra Labs
              </Link>
            </div>
          </motion.div>
        </div>

        <div className="mt-14 flex items-center gap-4 text-mute" aria-hidden>
          <span className="relative block h-12 w-px overflow-hidden bg-white/10">
            <span className="absolute inset-0 bg-bone" style={{ animation: reduce ? undefined : 'scroll-cue 2.4s var(--ease-out-expo) infinite' }} />
          </span>
          <span className="eyebrow">Scroll</span>
        </div>
      </div>
    </section>
  );
}

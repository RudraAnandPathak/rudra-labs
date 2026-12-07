'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { DomainWithProjects, Project } from '@/data/types';
import type { UniverseGraph } from '@/lib/registry-core';
import { useWebGL } from './webgl';

const UniverseScene = dynamic(() => import('./UniverseScene'), { ssr: false, loading: () => <p className="p-8 eyebrow">Loading the Universe…</p> });

export function UniverseView({ graph, projects, domains }: { graph: UniverseGraph; projects: Project[]; domains: DomainWithProjects[] }) {
  const reduce = !!useReducedMotion();
  const gl = useWebGL();
  const [pick, setMode] = useState<'3d' | 'directory' | null>(null);
  const mode = pick ?? (gl ? '3d' : 'directory');
  const [selected, setSelected] = useState<string | null>(null);

  const byId = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph]);
  const sel = selected ? byId.get(selected) : null;
  const project = sel?.kind === 'project' ? projects.find((p) => p.slug === sel.ref) : undefined;
  const domain = sel?.kind === 'domain' ? domains.find((d) => d.id === sel.ref) : undefined;
  const linked = sel ? sel.links.map((l) => byId.get(l)).filter(Boolean) : [];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="View mode" className="flex gap-1">
          <button type="button" disabled={!gl} aria-pressed={mode === '3d'} onClick={() => setMode('3d')} className={`btn ${mode === '3d' ? 'btn-solid' : 'btn-ghost'} disabled:opacity-40`}>3D view</button>
          <button type="button" aria-pressed={mode === 'directory'} onClick={() => setMode('directory')} className={`btn ${mode === 'directory' ? 'btn-solid' : 'btn-ghost'}`}>Directory</button>
        </div>
        {gl === false && <p className="eyebrow">3D is unavailable in this browser, so the directory is shown.</p>}
        {mode === '3d' && <p className="eyebrow">Drag to rotate · scroll to zoom · click a node</p>}
      </div>

      {mode === '3d' && gl ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <div className="relative h-[70vh] min-h-[420px] overflow-hidden border border-white/10" role="application" aria-label="Interactive 3D map of projects and domains. The Directory view lists the same content.">
            <UniverseScene graph={graph} selected={selected} onSelect={setSelected} reduce={reduce} />
          </div>
          <aside aria-live="polite" className="border border-white/10 p-6">
            {sel ? (
              <div className="space-y-4">
                <p className="eyebrow">{sel.kind === 'project' ? 'Project' : 'Domain'}</p>
                <h2 className="display text-4xl tracking-[-0.04em]">{sel.label}</h2>
                <p className="text-silver">{project?.tagline ?? domain?.description}</p>
                {sel.kind === 'project' ? <Link href={`/work/${sel.ref}/`} className="btn btn-solid">Open project →</Link> : <Link href={`/domains/#${sel.ref}`} className="btn btn-solid">Open domain →</Link>}
                {linked.length > 0 && (
                  <div>
                    <p className="eyebrow mb-2">{sel.kind === 'project' ? 'Domains' : 'Projects'}</p>
                    <ul className="flex flex-wrap gap-2">
                      {linked.map((n) => <li key={n!.id}><button type="button" onClick={() => setSelected(n!.id)} className="rounded-full border border-white/15 px-3 py-1 text-sm hover:border-white/40">{n!.label}</button></li>)}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-silver">Select a node. Diamonds are domains; spheres are projects. Lines show which projects belong to which domains.</p>
            )}
          </aside>
        </div>
      ) : (
        <ul className="grid gap-x-10 gap-y-12 md:grid-cols-2">
          {domains.filter((d) => d.count > 0).map((d) => (
            <li key={d.id} id={`dir-${d.id}`} className="border-t border-white/10 pt-5">
              <h2 className="display text-3xl tracking-[-0.04em]"><span aria-hidden className="mr-3 inline-block h-2 w-2 rounded-full" style={{ background: d.color }} />{d.name}</h2>
              <p className="mt-2 text-sm text-silver">{d.description}</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {d.projectSlugs.map((s) => { const p = projects.find((x) => x.slug === s); return p ? <li key={s}><Link href={`/work/${s}/`} className="rounded-full border border-white/15 px-3 py-1 text-sm hover:border-white/40">{p.name}</Link></li> : null; })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

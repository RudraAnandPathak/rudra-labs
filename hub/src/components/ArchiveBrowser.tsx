'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { Domain, Project, ProjectStatus } from '@/data/types';
import { queryProjects, STATUS_LABEL, type SortKey } from '@/lib/registry-core';
import { ProjectVisual } from './ProjectVisual';

const num = (n: number) => String(n).padStart(2, '0');

export function ArchiveBrowser({ projects, domains }: { projects: Project[]; domains: Domain[] }) {
  const reduce = useReducedMotion();
  const [q, setQ] = useState('');
  const [domain, setDomain] = useState('all');
  const [status, setStatus] = useState<ProjectStatus | 'all'>('all');
  const [sort, setSort] = useState<SortKey>('number');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [view, setView] = useState<'grid' | 'list'>('grid');

  const used = useMemo(() => domains.filter((d) => projects.some((p) => p.domainIds.includes(d.id))), [domains, projects]);
  const list = useMemo(() => queryProjects(projects, domains, { q, domain, status, sort, featuredOnly }), [projects, domains, q, domain, status, sort, featuredOnly]);
  const dirty = q || domain !== 'all' || status !== 'all' || featuredOnly || sort !== 'number';
  const reset = () => { setQ(''); setDomain('all'); setStatus('all'); setSort('number'); setFeaturedOnly(false); };
  const t = reduce ? { duration: 0 } : { duration: 0.45, ease: [0.16, 1, 0.3, 1] as const };

  return (
    <div>
      <div className="sticky top-0 z-20 -mx-5 border-b border-white/10 bg-obsidian/90 px-5 py-4 backdrop-blur md:-mx-10 md:px-10">
        <div className="flex flex-wrap items-center gap-3">
          <label className="sr-only" htmlFor="archive-search">Search projects</label>
          <input id="archive-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, domain, technology…" className="field field-inline min-w-[14rem] flex-1" />
          <label className="sr-only" htmlFor="archive-domain">Domain</label>
          <select id="archive-domain" value={domain} onChange={(e) => setDomain(e.target.value)} className="field field-inline">
            <option value="all">All domains</option>
            {used.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <label className="sr-only" htmlFor="archive-status">Status</label>
          <select id="archive-status" value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus | 'all')} className="field field-inline">
            <option value="all">Any status</option>
            {(Object.keys(STATUS_LABEL) as ProjectStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
          <label className="sr-only" htmlFor="archive-sort">Sort</label>
          <select id="archive-sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="field field-inline">
            <option value="number">Sort: Number</option>
            <option value="name">Sort: Name</option>
            <option value="status">Sort: Status</option>
            <option value="domain">Sort: Domain</option>
          </select>
          <button type="button" aria-pressed={featuredOnly} onClick={() => setFeaturedOnly((v) => !v)} className={`btn ${featuredOnly ? 'btn-solid' : 'btn-ghost'}`}>Featured</button>
          <div role="group" aria-label="View" className="ml-auto flex gap-1">
            <button type="button" aria-pressed={view === 'grid'} onClick={() => setView('grid')} className={`btn ${view === 'grid' ? 'btn-solid' : 'btn-ghost'}`}>Grid</button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')} className={`btn ${view === 'list' ? 'btn-solid' : 'btn-ghost'}`}>List</button>
          </div>
        </div>
        <p className="eyebrow mt-3" role="status" aria-live="polite">
          {list.length} of {projects.length} projects{dirty ? ' · ' : ''}
          {dirty && <button type="button" onClick={reset} className="link-u">Reset filters</button>}
        </p>
      </div>

      {list.length === 0 ? (
        <div className="py-32 text-center">
          <p className="display text-4xl tracking-[-0.04em]">Nothing matches.</p>
          <button type="button" onClick={reset} className="btn btn-ghost mt-6">Reset filters</button>
        </div>
      ) : view === 'grid' ? (
        <motion.ul layout className="grid gap-x-8 gap-y-16 py-12 md:grid-cols-12">
          <AnimatePresence mode="popLayout">
            {list.map((p, i) => {
              const span = ['md:col-span-7', 'md:col-span-5', 'md:col-span-4', 'md:col-span-8', 'md:col-span-6', 'md:col-span-6'][i % 6];
              const push = i % 6 === 1 ? 'md:mt-24' : i % 6 === 2 ? 'md:mt-10' : '';
              return (
                <motion.li key={p.slug} layout={!reduce} initial={reduce ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0 }} transition={t} className={`${span} ${push}`}>
                  <Link href={`/work/${p.slug}/`} className="group block">
                    <div className="aspect-[16/10] overflow-hidden bg-charcoal">
                      <div className="h-full w-full transition duration-700 group-hover:scale-[1.04]">
                        <ProjectVisual project={p} sizes="(min-width:768px) 50vw, 100vw" />
                      </div>
                    </div>
                    <div className="mt-4 flex items-baseline justify-between gap-4">
                      <h2 className="display text-3xl tracking-[-0.045em] md:text-5xl">{p.name}</h2>
                      <span className="eyebrow shrink-0">{num(p.number)}</span>
                    </div>
                    <p className="mt-1 text-sm text-silver">{p.tagline}</p>
                    <p className="eyebrow mt-3 flex gap-4"><span>{p.category}</span><span style={{ color: p.theme.accent }}>{STATUS_LABEL[p.status]}</span></p>
                  </Link>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </motion.ul>
      ) : (
        <ul className="py-6">
          <AnimatePresence initial={false}>
            {list.map((p) => (
              <motion.li key={p.slug} layout={!reduce} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduce ? undefined : { opacity: 0 }} transition={t} className="border-b border-white/10">
                <Link href={`/work/${p.slug}/`} className="group grid grid-cols-[3rem_1fr] items-baseline gap-4 py-6 transition-colors hover:text-white md:grid-cols-[4rem_1.4fr_1fr_8rem] md:py-8">
                  <span className="eyebrow">{num(p.number)}</span>
                  <span className="display text-3xl tracking-[-0.045em] transition-transform duration-500 group-hover:translate-x-3 md:text-6xl">{p.name}</span>
                  <span className="col-start-2 text-sm text-silver md:col-start-auto">{p.category}</span>
                  <span className="eyebrow col-start-2 md:col-start-auto md:text-right" style={{ color: p.theme.accent }}>{STATUS_LABEL[p.status]}</span>
                </Link>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

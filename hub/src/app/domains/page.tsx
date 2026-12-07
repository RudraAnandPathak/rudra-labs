import type { Metadata } from 'next';
import Link from 'next/link';
import { Reveal } from '@/components/Reveal';
import { getRegistry } from '@/lib/registry';

export const metadata: Metadata = {
  title: 'Domains',
  description: 'The fields Rudra Labs works in, and the projects built in each.',
  alternates: { canonical: '/domains/' },
};

export default function DomainsPage() {
  const { domains, projects } = getRegistry();
  return (
    <div className="mx-auto max-w-[1600px] px-5 pb-32 pt-36 md:px-10">
      <p className="eyebrow mb-4">Where we work</p>
      <h1 className="display text-[clamp(4rem,14vw,14rem)] leading-[0.82] tracking-[-0.06em]">Domains<span className="text-violet">.</span></h1>
      <div className="mt-24 space-y-0">
        {domains.map((d, i) => (
          <Reveal key={d.id} className="scroll-mt-28">
            <section id={d.id} aria-labelledby={`h-${d.id}`} className={`grid gap-6 border-t border-white/10 py-10 md:grid-cols-12 md:py-14 ${i % 2 ? 'md:[&>*:first-child]:col-start-6' : ''}`}>
              <div className="md:col-span-7">
                <p className="eyebrow mb-3" style={{ color: d.color }}>{String(i + 1).padStart(2, '0')} · {d.count} {d.count === 1 ? 'project' : 'projects'}</p>
                <h2 id={`h-${d.id}`} className="display text-[clamp(2.2rem,5vw,5rem)] leading-[0.95] tracking-[-0.05em]">{d.name}</h2>
                <p className="mt-4 max-w-xl text-silver">{d.description}</p>
              </div>
              <div className="md:col-span-4 md:col-start-9 md:self-end">
                {d.count > 0 ? (
                  <ul className="flex flex-wrap gap-2">
                    {d.projectSlugs.map((s) => { const p = projects.find((x) => x.slug === s); return p ? <li key={s}><Link href={`/work/${s}/`} className="inline-block rounded-full border border-white/15 px-4 py-1.5 text-sm transition hover:border-white/50">{p.name}</Link></li> : null; })}
                  </ul>
                ) : (
                  <p className="eyebrow">No projects here yet</p>
                )}
              </div>
            </section>
          </Reveal>
        ))}
      </div>
    </div>
  );
}

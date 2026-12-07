import type { Metadata } from 'next';
import Link from 'next/link';
import { Reveal } from '@/components/Reveal';
import { getCapabilities, getProjects } from '@/lib/registry';
import { projectsForCapability, uncategorisedTechnologies } from '@/lib/registry-core';

export const metadata: Metadata = {
  title: 'Engineering',
  description: 'The technologies and approaches Rudra Labs has actually used, each tied to the projects that use it.',
  alternates: { canonical: '/engineering/' },
};

export default function EngineeringPage() {
  const projects = getProjects();
  const caps = getCapabilities()
    .map((c) => ({ ...c, projects: projectsForCapability(projects, c.evidence) }))
    .filter((c) => c.projects.length > 0);
  const other = uncategorisedTechnologies(projects, getCapabilities().map((c) => c.evidence));
  return (
    <div className="mx-auto max-w-[1600px] px-5 pb-32 pt-36 md:px-10">
      <p className="eyebrow mb-4">Engineering</p>
      <h1 className="display text-[clamp(3.4rem,11vw,11rem)] leading-[0.84] tracking-[-0.06em]">How it&rsquo;s built<span className="text-violet">.</span></h1>
      <p className="mt-8 max-w-xl text-silver">Only capabilities with evidence in a shipped project are listed. Each one links to the projects that use it.</p>
      <div className="mt-20">
        {caps.map((c) => (
          <Reveal key={c.id}>
            <section aria-labelledby={`c-${c.id}`} className="grid gap-6 border-t border-white/10 py-10 md:grid-cols-12">
              <div className="md:col-span-5">
                <p className="eyebrow mb-2">{c.group}</p>
                <h2 id={`c-${c.id}`} className="display text-3xl tracking-[-0.04em] md:text-5xl">{c.name}</h2>
              </div>
              <div className="md:col-span-7">
                <p className="max-w-xl text-silver">{c.description}</p>
                <ul className="mt-5 flex flex-wrap gap-2">
                  {c.projects.map((p) => <li key={p.slug}><Link href={`/work/${p.slug}/`} className="inline-block rounded-full border border-white/15 px-3 py-1 text-sm hover:border-white/50">{p.name}</Link></li>)}
                </ul>
              </div>
            </section>
          </Reveal>
        ))}
      </div>
      {other.length > 0 && (
        <section aria-labelledby="other" className="border-t border-white/10 py-10">
          <h2 id="other" className="eyebrow mb-4">Also used</h2>
          <ul className="flex flex-wrap gap-2">{other.map((t) => <li key={t} className="rounded-full border border-white/10 px-3 py-1 text-sm text-silver">{t}</li>)}</ul>
        </section>
      )}
    </div>
  );
}

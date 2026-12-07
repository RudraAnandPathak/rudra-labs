import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { Parallax } from '@/components/Parallax';
import { ProjectArt } from '@/components/ProjectArt';
import { ProjectVisual } from '@/components/ProjectVisual';
import { Reveal } from '@/components/Reveal';
import type { Identity, Project } from '@/data/types';
import { getProject, getProjects } from '@/lib/registry';
import { SITE } from '@/lib/site';
import { STATUS_LABEL } from '@/lib/registry-core';

export const dynamicParams = false;

export function generateStaticParams() {
  return getProjects().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) return {};
  return {
    title: p.name,
    description: p.tagline,
    alternates: { canonical: `/work/${p.slug}/` },
    openGraph: { title: `${p.name} — ${SITE.name}`, description: p.tagline, url: `/work/${p.slug}/` },
  };
}

/** Each identity changes the label vocabulary and the shape of the hero, not just the colour. */
const IDENTITY: Record<Identity, { kicker: string; heroLayout: 'split' | 'full' | 'stack'; mono: boolean }> = {
  data: { kicker: 'Data product', heroLayout: 'split', mono: false },
  atmospheric: { kicker: 'Atmosphere', heroLayout: 'full', mono: false },
  cartographic: { kicker: 'Cartographic', heroLayout: 'full', mono: true },
  engineering: { kicker: 'Engineering build', heroLayout: 'stack', mono: true },
  enterprise: { kicker: 'Enterprise tool', heroLayout: 'split', mono: false },
  scientific: { kicker: 'Scientific', heroLayout: 'stack', mono: true },
  editorial: { kicker: 'Editorial', heroLayout: 'split', mono: false },
  civic: { kicker: 'Civic', heroLayout: 'stack', mono: false },
};

const num = (n: number) => String(n).padStart(2, '0');

function Section({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-6 border-t border-[var(--line)] py-14 md:grid-cols-12 md:py-20">
      <h2 id={id} className="eyebrow md:col-span-3">{label}</h2>
      <div className="md:col-span-9">{children}</div>
    </section>
  );
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) notFound();
  const all = getProjects();
  const related = p.relatedSlugs.map((s) => all.find((x) => x.slug === s)).filter((x): x is Project => !!x);
  const id = IDENTITY[p.theme.identity];
  const paper = p.theme.surface === 'paper';
  const shots = p.images.filter((i) => i.kind !== 'logo');
  const hasSteps = !!p.architecture?.length;

  return (
    <div className={paper ? 'surface-paper min-h-screen' : 'min-h-screen'} style={{ ['--accent' as string]: p.theme.accent, ...(paper ? {} : { ['--line' as string]: 'rgba(255,255,255,0.1)' }) }}>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'CreativeWork', name: p.name, description: p.tagline, genre: p.category, url: `${SITE.url}/work/${p.slug}/`, creator: { '@type': 'Organization', name: SITE.name }, ...(p.liveUrl ? { sameAs: [p.liveUrl] } : {}) }} />
      <div className="relative isolate overflow-hidden">
        <ProjectArt motif={p.theme.motif} seed={`${p.slug}-bg`} accent={p.theme.accent} className="pointer-events-none absolute -right-[10%] top-0 -z-10 h-[90vh] w-[80vw] opacity-40" />
        <div className="mx-auto max-w-[1600px] px-5 pb-16 pt-36 md:px-10">
          <nav aria-label="Breadcrumb" className="eyebrow mb-10"><Link href="/work/" className="link-u">Work</Link> / {p.name}</nav>
          <p className={`eyebrow mb-4 flex flex-wrap gap-x-4 ${id.mono ? 'font-mono' : ''}`}>
            <span>{num(p.number)}</span><span>{id.kicker}</span><span>{p.category}</span>
            <span style={{ color: p.theme.accent }}>{STATUS_LABEL[p.status]}</span>
          </p>
          <h1 className="display text-[clamp(4.4rem,16vw,17rem)] leading-[0.82] tracking-[-0.065em]">{p.name}</h1>
          <div className={`mt-10 grid gap-10 ${id.heroLayout === 'split' ? 'md:grid-cols-[1fr_1fr]' : id.heroLayout === 'stack' ? 'md:grid-cols-[2fr_1fr]' : ''}`}>
            <p className="display max-w-3xl text-[clamp(1.5rem,3vw,2.6rem)] leading-[1.05] tracking-[-0.03em]">{p.tagline}</p>
            <div className="space-y-6">
              <p className="max-w-lg text-[var(--muted,theme(colors.silver))]">{p.intro}</p>
              <div className="flex flex-wrap gap-3">
                {p.liveUrl && <a href={p.liveUrl} target="_blank" rel="noopener noreferrer" className="btn btn-solid">Visit live site ↗</a>}
                {p.githubUrl && <a href={p.githubUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">View on GitHub ↗</a>}
              </div>
              {p.note && <p className="max-w-lg border-l-2 pl-4 text-sm opacity-75" style={{ borderColor: p.theme.accent }}>{p.note}</p>}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <Reveal>
          <Parallax className="aspect-[16/9] bg-charcoal" amount={50}>
            <ProjectVisual project={p} priority sizes="100vw" />
          </Parallax>
        </Reveal>

        <div className="mt-20">
          {p.problem && <Section id="problem" label="The problem"><p className="display max-w-4xl text-[clamp(1.5rem,2.8vw,2.5rem)] leading-[1.1] tracking-[-0.03em]">{p.problem}</p></Section>}
          {p.overview && <Section id="overview" label="Overview"><p className="max-w-3xl text-lg opacity-80">{p.overview}</p></Section>}
          {p.features?.length ? (
            <Section id="features" label="Features">
              <ol className="grid gap-x-12 md:grid-cols-2">
                {p.features.map((f, i) => (
                  <li key={f} className="flex gap-4 border-b border-[var(--line)] py-4"><span className="eyebrow pt-1">{num(i + 1)}</span><span>{f}</span></li>
                ))}
              </ol>
            </Section>
          ) : null}
          {hasSteps && (
            <Section id="architecture" label="Architecture & workflow">
              <ol className="relative space-y-0 border-l border-[var(--line)] pl-8">
                {p.architecture!.map((s, i) => (
                  <li key={s.label} className="relative pb-8 last:pb-0">
                    <span aria-hidden className="absolute -left-[2.45rem] top-1 grid h-5 w-5 place-items-center rounded-full border bg-[var(--bg,#08080a)] text-[0.6rem]" style={{ borderColor: p.theme.accent }}>{i + 1}</span>
                    <h3 className="display text-2xl tracking-[-0.03em]">{s.label}</h3>
                    <p className="mt-1 max-w-xl opacity-75">{s.detail}</p>
                  </li>
                ))}
              </ol>
            </Section>
          )}
          {p.technologies?.length ? (
            <Section id="tech" label="Technologies">
              <ul className="flex flex-wrap gap-2">{p.technologies.map((t) => <li key={t} className="rounded-full border border-[var(--line)] px-4 py-1.5 text-sm">{t}</li>)}</ul>
              {p.dataSources?.length ? (<><p className="eyebrow mb-3 mt-10">Data sources</p><ul className="flex flex-wrap gap-2">{p.dataSources.map((t) => <li key={t} className="rounded-full border border-[var(--line)] px-4 py-1.5 text-sm opacity-80">{t}</li>)}</ul></>) : null}
            </Section>
          ) : null}
          {p.hasScreenshots && shots.length > 1 && (
            <Section id="shots" label="Screenshots">
              <div className="grid gap-6 md:grid-cols-2">{shots.map((s, i) => <ProjectVisual key={s.src} project={p} index={i} sizes="(min-width:768px) 40vw, 100vw" />)}</div>
            </Section>
          )}
          {!p.hasScreenshots && (
            <Section id="shots" label="Screenshots"><p className="max-w-xl opacity-75">No screenshots have been added for {p.name} yet. The artwork above is a labelled placeholder. Drop images into <code className="font-mono text-sm">public/images/projects/{p.slug}/</code> and they appear automatically.</p></Section>
          )}
        </div>

        {related.length > 0 && (
          <section aria-labelledby="related" className="border-t border-[var(--line)] py-16 md:py-24">
            <h2 id="related" className="eyebrow mb-8">Related projects</h2>
            <ul className="grid gap-8 md:grid-cols-3">
              {related.map((r) => (
                <li key={r.slug}>
                  <Link href={`/work/${r.slug}/`} className="group block">
                    <div className="aspect-[16/10] overflow-hidden bg-charcoal"><div className="h-full w-full transition duration-700 group-hover:scale-[1.04]"><ProjectVisual project={r} sizes="(min-width:768px) 30vw, 100vw" showLabel={false} /></div></div>
                    <p className="display mt-3 text-3xl tracking-[-0.04em]">{r.name}</p>
                    <p className="text-sm opacity-70">{r.tagline}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

import Link from 'next/link';
import type { Project } from '@/data/types';
import { STATUS_LABEL } from '@/lib/registry-core';
import { Parallax } from './Parallax';
import { ProjectVisual } from './ProjectVisual';
import { Reveal } from './Reveal';

const num = (n: number) => String(n).padStart(2, '0');

function Meta({ p }: { p: Project }) {
  return (
    <p className="eyebrow flex flex-wrap gap-x-4 gap-y-1">
      <span>{num(p.number)}</span>
      <span>{p.category}</span>
      <span style={{ color: p.theme.accent }}>{STATUS_LABEL[p.status]}</span>
    </p>
  );
}

function Title({ p, className = '' }: { p: Project; className?: string }) {
  return (
    <h3 className={`display leading-[0.86] tracking-[-0.055em] ${className}`}>
      <Link href={`/work/${p.slug}/`} className="group inline-block">
        {p.name}
        <span aria-hidden className="ml-2 inline-block translate-y-0 text-[0.4em] opacity-0 transition group-hover:translate-x-2 group-hover:opacity-100" style={{ color: p.theme.accent }}>
          →
        </span>
      </Link>
    </h3>
  );
}

function Frame({ p, ratio, sizes, amount }: { p: Project; ratio: string; sizes?: string; amount?: number }) {
  return (
    <Link href={`/work/${p.slug}/`} aria-label={`Open ${p.name}`} className="block">
      <Parallax className={`${ratio} bg-charcoal`} amount={amount}>
        <ProjectVisual project={p} sizes={sizes} />
      </Parallax>
    </Link>
  );
}

/** Six different compositions, cycled by featured position. */
function Feature({ p, i }: { p: Project; i: number }) {
  const v = i % 6;
  const Intro = <p className="max-w-md text-silver">{p.intro}</p>;

  if (v === 0)
    return (
      <article className="grid items-end gap-8 md:grid-cols-12 md:gap-12">
        <Reveal className="md:col-span-8"><Frame p={p} ratio="aspect-[16/10]" /></Reveal>
        <Reveal delay={0.1} className="space-y-6 md:col-span-4 md:pb-6">
          <Meta p={p} />
          <Title p={p} className="text-[clamp(2.6rem,5vw,5.6rem)]" />
          {Intro}
        </Reveal>
      </article>
    );

  if (v === 1)
    return (
      <article className="grid gap-8 md:grid-cols-12 md:gap-12">
        <Reveal className="space-y-6 md:col-span-5 md:pt-24">
          <Meta p={p} />
          <Title p={p} className="text-[clamp(2.8rem,6.2vw,7rem)]" />
          {Intro}
        </Reveal>
        <Reveal delay={0.1} className="md:col-span-6 md:col-start-7 md:mt-24"><Frame p={p} ratio="aspect-[4/5]" sizes="(min-width:768px) 45vw, 100vw" amount={60} /></Reveal>
      </article>
    );

  if (v === 2)
    return (
      <article className="relative">
        <Reveal><Frame p={p} ratio="aspect-[21/10] md:aspect-[21/9]" sizes="100vw" /></Reveal>
        <div className="relative z-10 -mt-10 flex flex-col gap-4 md:-mt-24 md:ml-[8%]">
          <Meta p={p} />
          <Title p={p} className="mix-blend-difference text-[clamp(3.6rem,13vw,14rem)]" />
          <div className="md:ml-[40%]">{Intro}</div>
        </div>
      </article>
    );

  if (v === 3)
    return (
      <article className="surface-paper -mx-5 bg-[var(--bg)] px-5 py-16 text-[var(--fg)] md:-mx-10 md:px-10 md:py-28">
        <div className="mx-auto grid max-w-[1600px] gap-10 md:grid-cols-12">
          <Reveal className="space-y-6 md:col-span-5">
            <Meta p={p} />
            <Title p={p} className="text-[clamp(2.8rem,6.4vw,7rem)]" />
            <p className="max-w-md opacity-70">{p.intro}</p>
          </Reveal>
          <Reveal delay={0.1} className="md:col-span-7"><Frame p={p} ratio="aspect-[16/11]" /></Reveal>
        </div>
      </article>
    );

  if (v === 4)
    return (
      <article className="grid gap-8 md:grid-cols-12 md:gap-12">
        <Reveal className="md:col-span-3">
          <span className="display block text-[clamp(5rem,14vw,14rem)] leading-[0.8] tracking-[-0.08em] text-white/10">{num(p.number)}</span>
        </Reveal>
        <Reveal delay={0.08} className="md:col-span-5"><Frame p={p} ratio="aspect-[3/4]" sizes="(min-width:768px) 40vw, 100vw" amount={50} /></Reveal>
        <Reveal delay={0.16} className="space-y-6 md:col-span-4 md:self-end md:pb-10">
          <Meta p={p} />
          <Title p={p} className="text-[clamp(2.4rem,4.6vw,5rem)]" />
          {Intro}
        </Reveal>
      </article>
    );

  return (
    <article className="grid items-center gap-8 md:grid-cols-12 md:gap-12">
      <Reveal className="md:col-span-6 md:col-start-2"><Frame p={p} ratio="aspect-[16/9]" /></Reveal>
      <Reveal delay={0.1} className="space-y-6 md:col-span-4 md:-ml-24 md:mt-40">
        <Meta p={p} />
        <Title p={p} className="text-[clamp(2.6rem,5vw,5.4rem)]" />
        {Intro}
      </Reveal>
    </article>
  );
}

export function SelectedWork({ projects }: { projects: Project[] }) {
  if (!projects.length) return null;
  return (
    <section aria-labelledby="selected-work" className="mx-auto max-w-[1600px] px-5 pb-24 md:px-10">
      <div className="mb-20 flex items-end justify-between gap-6 md:mb-32">
        <div>
          <p className="eyebrow mb-4">02 — Selected work</p>
          <h2 id="selected-work" className="display text-[clamp(2.4rem,6vw,6rem)] leading-[0.9] tracking-[-0.05em]">Work that matters.</h2>
        </div>
        <Link href="/work/" className="link-u hidden md:inline">View the full archive →</Link>
      </div>
      <div className="space-y-32 md:space-y-56">
        {projects.map((p, i) => (
          <Feature key={p.slug} p={p} i={i} />
        ))}
      </div>
      <div className="mt-24 md:hidden"><Link href="/work/" className="btn btn-ghost">View the full archive →</Link></div>
    </section>
  );
}

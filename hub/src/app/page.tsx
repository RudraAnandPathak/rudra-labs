import Link from 'next/link';
import { DomainMarquee } from '@/components/DomainMarquee';
import { Hero } from '@/components/Hero';
import { Intro } from '@/components/Intro';
import { Reveal } from '@/components/Reveal';
import { SelectedWork } from '@/components/SelectedWork';
import { Stats } from '@/components/Stats';
import { getRegistry } from '@/lib/registry';

export default function HomePage() {
  const { universe, stats, featured, domains } = getRegistry();
  return (
    <>
      <Hero graph={universe} />
      <Intro />
      <Stats stats={stats} />
      <div className="py-32 md:py-56"><SelectedWork projects={featured} /></div>
      <DomainMarquee domains={domains} />
      <section className="mx-auto max-w-[1600px] px-5 py-32 md:px-10 md:py-48">
        <Reveal>
          <h2 className="display text-[clamp(3rem,10vw,10rem)] leading-[0.86] tracking-[-0.06em]">
            Build things<br />that matter<span className="text-violet">.</span>
          </h2>
        </Reveal>
        <Reveal delay={0.1} className="mt-12 flex flex-wrap gap-3">
          <Link href="/work/" className="btn btn-solid">Browse all {stats.total} projects →</Link>
          <Link href="/universe/" className="btn btn-ghost">Enter the Universe</Link>
          <Link href="/contact/" className="btn btn-ghost">Get in touch</Link>
        </Reveal>
      </section>
    </>
  );
}

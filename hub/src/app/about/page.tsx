import type { Metadata } from 'next';
import Link from 'next/link';
import { Reveal } from '@/components/Reveal';
import { getRegistry } from '@/lib/registry';

export const metadata: Metadata = {
  title: 'About',
  description: 'Rudra Labs is an independent technology initiative: curious, self-directed and shipping real products.',
  alternates: { canonical: '/about/' },
};

export default function AboutPage() {
  const { stats } = getRegistry();
  const principles = [
    ['Ship it for real', 'A project is finished when it is live and usable, not when the idea is exciting.'],
    ['Say what is true', 'No inflated claims. If a link, screenshot or repository does not exist yet, the site says so.'],
    ['Use public data well', 'Many projects start from open datasets and ask what a careful interface can reveal in them.'],
    ['One identity per product', 'Each project gets its own look, because each solves a different problem.'],
  ];
  return (
    <div className="mx-auto max-w-[1600px] px-5 pb-32 pt-36 md:px-10">
      <p className="eyebrow mb-4">About</p>
      <h1 className="display text-[clamp(3rem,9.5vw,10rem)] leading-[0.88] tracking-[-0.055em]">
        Built Through Curiosity.<br /><span className="text-violet">Driven by Possibility.</span>
      </h1>
      <div className="mt-24 grid gap-12 md:grid-cols-12">
        <Reveal className="md:col-span-5"><p className="display text-3xl leading-tight tracking-[-0.03em]">Rudra Labs is an independent technology initiative.</p></Reveal>
        <Reveal delay={0.1} className="space-y-6 text-lg text-silver md:col-span-6 md:col-start-7">
          <p>It began as a challenge to build fifteen websites in fifteen days, each in a different field, each deployed on Cloudflare. The challenge was completed, and the work now lives together here, {stats.total} projects across {stats.domainsInUse} domains.</p>
          <p>It is a one-person studio run by a student, driven by curiosity rather than a client brief. That is the whole story, and it is the honest one.</p>
        </Reveal>
      </div>
      <ul className="mt-32 grid border-t border-white/10 md:grid-cols-2">
        {principles.map(([t, d], i) => (
          <Reveal as="li" key={t} delay={i * 0.06} className={`border-b border-white/10 py-10 md:pr-12 ${i % 2 ? 'md:border-l md:pl-12' : ''}`}>
            <p className="eyebrow mb-3">{String(i + 1).padStart(2, '0')}</p>
            <h2 className="display text-3xl tracking-[-0.04em]">{t}</h2>
            <p className="mt-3 max-w-md text-silver">{d}</p>
          </Reveal>
        ))}
      </ul>
      <div className="mt-24 flex flex-wrap gap-3">
        <Link href="/work/" className="btn btn-solid">See the work →</Link>
        <Link href="/engineering/" className="btn btn-ghost">How it is built</Link>
        <Link href="/contact/" className="btn btn-ghost">Contact</Link>
      </div>
    </div>
  );
}

import type { PortfolioStats } from '@/lib/registry-core';
import { Counter } from './Counter';
import { Reveal } from './Reveal';

/** Every figure is derived from the registry. Nothing here is typed by hand. */
export function Stats({ stats }: { stats: PortfolioStats }) {
  const items: { label: string; value: number }[] = [
    { label: 'Projects built', value: stats.total },
    { label: 'Live on the web', value: stats.liveSites },
    { label: 'Domains explored', value: stats.domainsInUse },
    { label: 'Technologies used', value: stats.technologies },
  ];
  return (
    <section aria-label="Portfolio in numbers" className="border-y border-white/10">
      <dl className="mx-auto grid max-w-[1600px] grid-cols-2 md:grid-cols-4">
        {items.map((s, i) => (
          <Reveal key={s.label} delay={i * 0.08} className={`px-5 py-12 md:px-10 md:py-20 ${i > 0 ? 'md:border-l md:border-white/10' : ''} ${i % 2 ? 'border-l border-white/10 md:border-l' : ''}`}>
            <dd className="display text-[clamp(3.2rem,9vw,8.5rem)] leading-none tracking-[-0.06em]">
              <Counter value={s.value} />
            </dd>
            <dt className="eyebrow mt-4">{s.label}</dt>
          </Reveal>
        ))}
      </dl>
    </section>
  );
}

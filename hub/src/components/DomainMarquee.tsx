import type { DomainWithProjects } from '@/data/types';

export function DomainMarquee({ domains }: { domains: DomainWithProjects[] }) {
  const items = domains.filter((d) => d.count > 0);
  const row = items.map((d) => (
    <span key={d.id} className="display flex items-center gap-10 whitespace-nowrap text-[clamp(2.4rem,6vw,5.5rem)] tracking-[-0.04em] text-white/25">
      {d.name}
      <span aria-hidden className="inline-block h-2 w-2 rounded-full" style={{ background: d.color }} />
    </span>
  ));
  return (
    <div aria-hidden className="overflow-hidden border-y border-white/10 py-8">
      <div className="marquee-track flex w-max gap-10">
        <div className="flex gap-10">{row}</div>
        <div className="flex gap-10">{row}</div>
      </div>
    </div>
  );
}

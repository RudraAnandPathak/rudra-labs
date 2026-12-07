import type { Metadata } from 'next';
import { UniverseView } from '@/components/UniverseView';
import { getRegistry } from '@/lib/registry';

export const metadata: Metadata = {
  title: 'The Rudra Labs Universe',
  description: 'An explorable map of every Rudra Labs project and the domains it belongs to.',
  alternates: { canonical: '/universe/' },
};

export default function UniversePage() {
  const { universe, projects, domains } = getRegistry();
  return (
    <div className="mx-auto max-w-[1600px] px-5 pb-32 pt-36 md:px-10">
      <p className="eyebrow mb-4">Explore</p>
      <h1 className="display text-[clamp(3.4rem,11vw,11rem)] leading-[0.84] tracking-[-0.06em]">The Rudra Labs<br />Universe<span className="text-violet">.</span></h1>
      <p className="mb-14 mt-8 max-w-xl text-silver">Every project and domain as one connected map, generated from the same registry as the rest of the site.</p>
      <UniverseView graph={universe} projects={projects} domains={domains} />
    </div>
  );
}

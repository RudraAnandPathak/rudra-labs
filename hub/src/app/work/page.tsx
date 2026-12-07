import type { Metadata } from 'next';
import { ArchiveBrowser } from '@/components/ArchiveBrowser';
import { getRegistry } from '@/lib/registry';

export const metadata: Metadata = {
  title: 'Work',
  description: 'The complete Rudra Labs archive: every project, searchable and filterable by domain and status.',
  alternates: { canonical: '/work/' },
};

export default function WorkPage() {
  const { projects, domains, stats } = getRegistry();
  return (
    <div className="mx-auto max-w-[1600px] px-5 pb-32 pt-36 md:px-10">
      <p className="eyebrow mb-4">The archive</p>
      <h1 className="display text-[clamp(4rem,14vw,14rem)] leading-[0.82] tracking-[-0.06em]">Work<span className="text-violet">.</span></h1>
      <p className="mt-8 max-w-xl text-silver">
        {stats.total} projects across {stats.domainsInUse} domains. Search, filter and sort, or switch to the list view.
      </p>
      <div className="mt-16">
        <ArchiveBrowser projects={projects} domains={domains} />
      </div>
    </div>
  );
}

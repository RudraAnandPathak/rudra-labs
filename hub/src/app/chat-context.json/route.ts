import { getRegistry } from '@/lib/registry';
import { STATUS_LABEL } from '@/lib/registry-core';
import { SITE } from '@/lib/site';

export const dynamic = 'force-static';

/** Compact, build-time snapshot of the registry for the chat assistant. Public data only. */
export function GET() {
  const { projects, domains } = getRegistry();
  const domainName = new Map(domains.map((d) => [d.id, d.name]));
  return Response.json({
    site: { name: SITE.name, tagline: SITE.tagline, description: SITE.description, url: SITE.url },
    projects: projects.map((p) => ({
      number: p.number,
      name: p.name,
      tagline: p.tagline,
      category: p.category,
      status: STATUS_LABEL[p.status],
      domains: p.domainIds.map((id) => domainName.get(id) ?? id),
      liveUrl: p.liveUrl,
      githubUrl: p.githubUrl,
      intro: p.intro,
      technologies: p.technologies,
      note: p.note,
    })),
  });
}

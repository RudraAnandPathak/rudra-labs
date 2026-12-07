import type { MetadataRoute } from 'next';
import { getProjects } from '@/lib/registry';
import { SITE } from '@/lib/site';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE.url.replace(/\/$/, '');
  const pages = ['/', '/work/', '/domains/', '/universe/', '/about/', '/engineering/', '/contact/'];
  return [
    ...pages.map((p) => ({ url: `${base}${p}`, changeFrequency: 'monthly' as const, priority: p === '/' ? 1 : 0.7 })),
    ...getProjects().map((p) => ({ url: `${base}/work/${p.slug}/`, changeFrequency: 'monthly' as const, priority: p.featured ? 0.8 : 0.6 })),
  ];
}

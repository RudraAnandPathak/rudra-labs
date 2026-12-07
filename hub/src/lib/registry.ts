import fs from 'node:fs';
import path from 'node:path';
import { DOMAINS } from '@/data/domains';
import { PROJECTS } from '@/data/projects';
import { CAPABILITIES } from '@/data/capabilities';
import type { DomainWithProjects, Project, ProjectImage } from '@/data/types';
import { readImageSize } from './image-size';
import {
  buildDomains,
  buildProjects,
  buildUniverse,
  featuredProjects,
  portfolioStats,
  withProjects,
  type PortfolioStats,
  type UniverseGraph,
} from './registry-core';

/**
 * Server-side registry. Reads public/images/projects/<slug>/ at build time so
 * dropping a screenshot into that folder is all it takes to show it.
 * Import this from server components only; pass plain data to client components.
 */

const IMG_ROOT = path.join(process.cwd(), 'public', 'images', 'projects');
const IMG_EXT = /\.(webp|png|jpe?g|avif)$/i;

function discoverImages(slug: string, name: string): ProjectImage[] {
  const dir = path.join(IMG_ROOT, slug);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => IMG_EXT.test(f))
    .sort()
    .flatMap((f) => {
      const size = readImageSize(path.join(dir, f));
      if (!size) return [];
      const base = f.replace(IMG_EXT, '').toLowerCase();
      const kind: ProjectImage['kind'] = base.startsWith('cover') ? 'cover' : base.startsWith('logo') ? 'logo' : 'screenshot';
      return [
        {
          src: `/images/projects/${slug}/${f}`,
          width: size.width,
          height: size.height,
          kind,
          alt: kind === 'logo' ? `${name} logo` : `Screenshot of ${name}`,
        },
      ];
    });
}

export interface Registry {
  projects: Project[];
  domains: DomainWithProjects[];
  stats: PortfolioStats;
  featured: Project[];
  universe: UniverseGraph;
}

let cache: Registry | null = null;

export function getRegistry(): Registry {
  if (cache) return cache;
  const images: Record<string, ProjectImage[]> = {};
  for (const p of PROJECTS) images[p.slug] = discoverImages(p.slug, p.name);
  const projects = buildProjects(PROJECTS, images);
  const domains = withProjects(buildDomains(DOMAINS, PROJECTS), projects);
  cache = {
    projects,
    domains,
    stats: portfolioStats(projects, domains),
    featured: featuredProjects(projects),
    universe: buildUniverse(projects, domains),
  };
  return cache;
}

export const getProjects = () => getRegistry().projects;
export const getDomains = () => getRegistry().domains;
export const getProject = (slug: string) => getRegistry().projects.find((p) => p.slug === slug);
export const getCapabilities = () => CAPABILITIES;

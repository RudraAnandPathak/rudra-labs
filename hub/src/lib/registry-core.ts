import type {
  Domain,
  DomainWithProjects,
  Project,
  ProjectImage,
  ProjectInput,
  ProjectStatus,
} from '@/data/types';

/** Pure registry logic. No filesystem access, so it runs in tests and in the browser. */

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  completed: 'Completed',
  'in-development': 'In Development',
  archived: 'Archived',
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function monogram(name: string): string {
  const words = name.replace(/[^A-Za-z0-9 ]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return (words[0][0].toUpperCase() + (words[0][1] ?? '').toLowerCase()).slice(0, 2);
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function titleFromId(id: string): string {
  return id
    .split('-')
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join(' ');
}

/** Returns a list of human-readable problems. Empty means the registry is valid. */
export function validateRegistry(inputs: ProjectInput[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  const slugs = new Set(inputs.map((p) => p.slug));
  for (const p of inputs) {
    const where = `Project "${p.slug || p.name || '?'}"`;
    if (!p.slug || !SLUG_RE.test(p.slug)) errors.push(`${where}: slug must be lowercase-kebab-case.`);
    if (seen.has(p.slug)) errors.push(`${where}: duplicate slug.`);
    seen.add(p.slug);
    if (!p.name?.trim()) errors.push(`${where}: name is required.`);
    if (!p.tagline?.trim()) errors.push(`${where}: tagline is required.`);
    if (!p.category?.trim()) errors.push(`${where}: category is required.`);
    if (!p.intro?.trim()) errors.push(`${where}: intro is required.`);
    if (!p.domains?.length) errors.push(`${where}: at least one domain is required.`);
    if (!['completed', 'in-development', 'archived'].includes(p.status)) errors.push(`${where}: invalid status "${p.status}".`);
    if (!p.theme?.accent || !p.theme.identity || !p.theme.motif) errors.push(`${where}: theme needs accent, identity and motif.`);
    for (const key of ['liveUrl', 'githubUrl'] as const) {
      const v = p[key];
      if (v !== undefined && !/^https:\/\/[^\s]+$/.test(v)) errors.push(`${where}: ${key} must be an https URL or omitted.`);
    }
    for (const r of p.related ?? []) {
      if (r === p.slug) errors.push(`${where}: related cannot include itself.`);
      else if (!slugs.has(r)) errors.push(`${where}: related slug "${r}" does not exist.`);
    }
  }
  return errors;
}

export function buildDomains(known: Domain[], inputs: ProjectInput[]): Domain[] {
  const byId = new Map(known.map((d) => [d.id, d]));
  const out = [...known];
  for (const p of inputs) {
    for (const id of p.domains) {
      if (!byId.has(id)) {
        const synth: Domain = {
          id,
          name: titleFromId(id),
          description: 'A technology area represented by projects in this portfolio.',
          color: '#b9bcc6',
        };
        byId.set(id, synth);
        out.push(synth);
      }
    }
  }
  return out;
}

export function buildProjects(
  inputs: ProjectInput[],
  imagesBySlug: Record<string, ProjectImage[]> = {},
): Project[] {
  const errors = validateRegistry(inputs);
  if (errors.length) throw new Error(`Invalid project registry:\n - ${errors.join('\n - ')}`);

  const domainsOf = new Map(inputs.map((p) => [p.slug, new Set(p.domains)]));
  return inputs.map((p, i) => {
    const images = imagesBySlug[p.slug] ?? [];
    let relatedSlugs = p.related ? [...p.related] : [];
    if (relatedSlugs.length === 0) {
      const mine = domainsOf.get(p.slug)!;
      relatedSlugs = inputs
        .filter((o) => o.slug !== p.slug)
        .map((o) => ({ slug: o.slug, shared: [...domainsOf.get(o.slug)!].filter((d) => mine.has(d)).length }))
        .filter((o) => o.shared > 0)
        .sort((a, b) => b.shared - a.shared)
        .slice(0, 3)
        .map((o) => o.slug);
    }
    return {
      ...p,
      number: i + 1,
      monogram: monogram(p.name),
      images,
      hasScreenshots: images.some((im) => im.kind === 'screenshot'),
      relatedSlugs,
      domainIds: [...p.domains],
    };
  });
}

export function withProjects(domains: Domain[], projects: Project[]): DomainWithProjects[] {
  return domains.map((d) => {
    const projectSlugs = projects.filter((p) => p.domainIds.includes(d.id)).map((p) => p.slug);
    return { ...d, projectSlugs, count: projectSlugs.length };
  });
}

export interface PortfolioStats {
  total: number;
  completed: number;
  inDevelopment: number;
  archived: number;
  featured: number;
  /** Domains that currently have at least one project. */
  domainsInUse: number;
  liveSites: number;
  technologies: number;
}

export function portfolioStats(projects: Project[], domains: DomainWithProjects[]): PortfolioStats {
  const techs = new Set<string>();
  for (const p of projects) for (const t of p.technologies ?? []) techs.add(t.toLowerCase());
  return {
    total: projects.length,
    completed: projects.filter((p) => p.status === 'completed').length,
    inDevelopment: projects.filter((p) => p.status === 'in-development').length,
    archived: projects.filter((p) => p.status === 'archived').length,
    featured: projects.filter((p) => p.featured).length,
    domainsInUse: domains.filter((d) => d.count > 0).length,
    liveSites: projects.filter((p) => !!p.liveUrl).length,
    technologies: techs.size,
  };
}

export function featuredProjects(projects: Project[]): Project[] {
  return projects
    .filter((p) => p.featured)
    .sort((a, b) => (a.featuredOrder ?? 999) - (b.featuredOrder ?? 999) || a.number - b.number);
}

export type SortKey = 'number' | 'name' | 'status' | 'domain';

export interface ArchiveQuery {
  q?: string;
  domain?: string | 'all';
  featuredOnly?: boolean;
  status?: ProjectStatus | 'all';
  sort?: SortKey;
}

export function queryProjects(projects: Project[], domains: Domain[], query: ArchiveQuery): Project[] {
  const q = (query.q ?? '').trim().toLowerCase();
  const domainName = new Map(domains.map((d) => [d.id, d.name.toLowerCase()]));
  const statusRank: Record<ProjectStatus, number> = { 'in-development': 0, completed: 1, archived: 2 };
  let list = projects.filter((p) => {
    if (query.featuredOnly && !p.featured) return false;
    if (query.domain && query.domain !== 'all' && !p.domainIds.includes(query.domain)) return false;
    if (query.status && query.status !== 'all' && p.status !== query.status) return false;
    if (!q) return true;
    const hay = [
      p.name,
      p.tagline,
      p.category,
      p.intro,
      ...(p.technologies ?? []),
      ...(p.dataSources ?? []),
      ...p.domainIds.map((d) => domainName.get(d) ?? d),
    ]
      .join(' ')
      .toLowerCase();
    return q.split(/\s+/).every((t) => hay.includes(t));
  });
  const sort = query.sort ?? 'number';
  list = [...list].sort((a, b) => {
    switch (sort) {
      case 'name':
        return a.name.localeCompare(b.name);
      case 'status':
        return statusRank[a.status] - statusRank[b.status] || a.number - b.number;
      case 'domain':
        return (domainName.get(a.domainIds[0]) ?? '').localeCompare(domainName.get(b.domainIds[0]) ?? '') || a.number - b.number;
      default:
        return a.number - b.number;
    }
  });
  return list;
}

/* ---------- Universe graph (derived from the registry) ---------- */

export interface UniverseNode {
  id: string;
  kind: 'domain' | 'project';
  label: string;
  /** Slug for projects, id for domains. */
  ref: string;
  color: string;
  position: [number, number, number];
  /** Related node ids (domains for a project, projects for a domain). */
  links: string[];
  size: number;
}

export interface UniverseEdge {
  from: string;
  to: string;
  kind: 'membership' | 'related';
}

export interface UniverseGraph {
  nodes: UniverseNode[];
  edges: UniverseEdge[];
}

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildUniverse(projects: Project[], domains: DomainWithProjects[]): UniverseGraph {
  const used = domains.filter((d) => d.count > 0);
  const R = 5.2;
  const nodes: UniverseNode[] = [];
  const edges: UniverseEdge[] = [];
  const dpos = new Map<string, [number, number, number]>();
  const golden = Math.PI * (3 - Math.sqrt(5));
  used.forEach((d, i) => {
    const y = used.length === 1 ? 0 : 1 - (i / (used.length - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = golden * i;
    const pos: [number, number, number] = [Math.cos(th) * r * R, y * R * 0.8, Math.sin(th) * r * R];
    dpos.set(d.id, pos);
    nodes.push({
      id: `d:${d.id}`,
      kind: 'domain',
      label: d.name,
      ref: d.id,
      color: d.color,
      position: pos,
      links: d.projectSlugs.map((s) => `p:${s}`),
      size: 0.16 + Math.min(d.count, 8) * 0.012,
    });
  });
  for (const p of projects) {
    const r = rng(hash(p.slug));
    const ds = p.domainIds.filter((d) => dpos.has(d));
    const c: [number, number, number] = [0, 0, 0];
    for (const d of ds) {
      const q = dpos.get(d)!;
      c[0] += q[0];
      c[1] += q[1];
      c[2] += q[2];
    }
    const n = Math.max(ds.length, 1);
    // Pull projects toward the centre of their domains, with a deterministic jitter.
    const pull = 0.55;
    const pos: [number, number, number] = [
      (c[0] / n) * pull + (r() - 0.5) * 2.2,
      (c[1] / n) * pull + (r() - 0.5) * 2.2,
      (c[2] / n) * pull + (r() - 0.5) * 2.2,
    ];
    nodes.push({
      id: `p:${p.slug}`,
      kind: 'project',
      label: p.name,
      ref: p.slug,
      color: p.theme.accent,
      position: pos,
      links: [...ds.map((d) => `d:${d}`), ...p.relatedSlugs.map((s) => `p:${s}`)],
      size: p.featured ? 0.26 : 0.2,
    });
    for (const d of ds) edges.push({ from: `p:${p.slug}`, to: `d:${d}`, kind: 'membership' });
  }
  const seen = new Set<string>();
  for (const p of projects) {
    for (const s of p.relatedSlugs) {
      const key = [p.slug, s].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ from: `p:${p.slug}`, to: `p:${s}`, kind: 'related' });
    }
  }
  return { nodes, edges };
}

/* ---------- Engineering capabilities ---------- */

export function projectsForCapability(projects: Project[], evidence: string[]): Project[] {
  const needles = evidence.map((e) => e.toLowerCase());
  return projects.filter((p) => {
    const hay = [...(p.technologies ?? []), ...(p.dataSources ?? [])].map((t) => t.toLowerCase());
    return needles.some((n) => hay.some((h) => h.includes(n)));
  });
}

export function uncategorisedTechnologies(projects: Project[], evidenceSets: string[][]): string[] {
  const needles = evidenceSets.flat().map((e) => e.toLowerCase());
  const out = new Set<string>();
  for (const p of projects) {
    for (const t of p.technologies ?? []) {
      if (!needles.some((n) => t.toLowerCase().includes(n))) out.add(t);
    }
  }
  return [...out].sort((a, b) => a.localeCompare(b));
}

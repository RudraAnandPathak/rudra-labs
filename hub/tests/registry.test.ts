import { describe, expect, it } from 'vitest';
import { DOMAINS } from '../src/data/domains';
import { PROJECTS } from '../src/data/projects';
import {
  buildDomains,
  buildProjects,
  buildUniverse,
  featuredProjects,
  portfolioStats,
  queryProjects,
  validateRegistry,
  withProjects,
} from '../src/lib/registry-core';
import type { ProjectInput } from '../src/data/types';

const make = (over: Partial<ProjectInput> = {}): ProjectInput => ({
  slug: 'sixteen',
  name: 'Sixteen',
  tagline: 'A new one',
  category: 'Testing',
  domains: ['brand-new-domain'],
  status: 'completed',
  intro: 'Intro.',
  theme: { accent: '#fff', identity: 'data', motif: 'signal' },
  ...over,
});

describe('registry validity', () => {
  it('the shipped registry has no validation errors', () => {
    expect(validateRegistry(PROJECTS)).toEqual([]);
  });
  it('rejects duplicate slugs, bad urls and dangling related slugs', () => {
    const errs = validateRegistry([make(), make({ liveUrl: 'http://x' }), make({ slug: 'b', related: ['zzz'] })]);
    expect(errs.join('\n')).toMatch(/duplicate slug/);
    expect(errs.join('\n')).toMatch(/https URL/);
    expect(errs.join('\n')).toMatch(/does not exist/);
  });
  it('all shipped domain ids used by projects are defined or synthesised', () => {
    const ids = new Set(DOMAINS.map((d) => d.id));
    const unknown = PROJECTS.flatMap((p) => p.domains).filter((d) => !ids.has(d));
    expect(unknown).toEqual([]);
  });
});

describe('derived data never hardcodes the project count', () => {
  const base = buildProjects(PROJECTS);
  const baseDomains = withProjects(buildDomains(DOMAINS, PROJECTS), base);

  it('counts follow the registry', () => {
    const s = portfolioStats(base, baseDomains);
    expect(s.total).toBe(PROJECTS.length);
    expect(s.completed + s.inDevelopment + s.archived).toBe(PROJECTS.length);
  });

  it('adding one entry adds one project, one number, one universe node and counts a new domain', () => {
    const next = [...PROJECTS, make()];
    const projects = buildProjects(next);
    const domains = withProjects(buildDomains(DOMAINS, next), projects);
    const stats = portfolioStats(projects, domains);
    expect(stats.total).toBe(PROJECTS.length + 1);
    expect(projects[projects.length - 1].number).toBe(PROJECTS.length + 1);
    expect(domains.find((d) => d.id === 'brand-new-domain')?.name).toBe('Brand New Domain');
    const graph = buildUniverse(projects, domains);
    expect(graph.nodes.filter((n) => n.kind === 'project')).toHaveLength(PROJECTS.length + 1);
    expect(graph.nodes.find((n) => n.id === 'd:brand-new-domain')).toBeTruthy();
  });

  it('featured list follows the featured flag and order', () => {
    const f = featuredProjects(base).map((p) => p.slug);
    expect(f).toEqual(PROJECTS.filter((p) => p.featured).sort((a, b) => (a.featuredOrder ?? 99) - (b.featuredOrder ?? 99)).map((p) => p.slug));
  });
});

describe('archive query', () => {
  const projects = buildProjects(PROJECTS);
  const domains = buildDomains(DOMAINS, PROJECTS);
  it('searches names, technologies and domains', () => {
    expect(queryProjects(projects, domains, { q: 'tender' }).map((p) => p.slug)).toContain('tenderlens');
    expect(queryProjects(projects, domains, { q: 'arduino' }).map((p) => p.slug)).toEqual(['avis']);
    expect(queryProjects(projects, domains, { q: 'cybersecurity' }).map((p) => p.slug)).toContain('cyberwatch');
  });
  it('filters by domain, featured and status, and sorts', () => {
    const f = queryProjects(projects, domains, { featuredOnly: true });
    expect(f.every((p) => p.featured)).toBe(true);
    const d = queryProjects(projects, domains, { domain: 'autonomous-systems' });
    expect(d.map((p) => p.slug)).toEqual(['avis']);
    const dev = queryProjects(projects, domains, { status: 'in-development' });
    expect(dev.every((p) => p.status === 'in-development')).toBe(true);
    const sorted = queryProjects(projects, domains, { sort: 'name' }).map((p) => p.name);
    expect([...sorted].sort((a, b) => a.localeCompare(b))).toEqual(sorted);
  });
});

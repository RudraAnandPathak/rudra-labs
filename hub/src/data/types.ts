/**
 * Registry types. Everything the site shows about a project comes from one
 * ProjectInput object in src/data/projects.ts. Add a project there (plus
 * optional images) and every page, filter, count, graph node and sitemap
 * entry updates itself.
 */
export type ProjectStatus = 'completed' | 'in-development' | 'archived';

/** Visual identity used by the detail page and its generated artwork. */
export type Identity =
  | 'data'
  | 'atmospheric'
  | 'cartographic'
  | 'engineering'
  | 'enterprise'
  | 'scientific'
  | 'editorial'
  | 'civic';

export type Motif =
  | 'orbit'
  | 'contour'
  | 'blueprint'
  | 'ledger'
  | 'network'
  | 'lattice'
  | 'signal'
  | 'route';

export interface ProjectTheme {
  /** Accent colour for this project (any CSS colour). */
  accent: string;
  /** Page surface: dark (default) or paper (warm off-white). */
  surface?: 'dark' | 'paper';
  identity: Identity;
  motif: Motif;
}

export interface ArchitectureStep {
  label: string;
  detail: string;
}

export interface ProjectInput {
  /** URL slug, unique, lowercase-kebab. Also the folder name under public/images/projects/. */
  slug: string;
  name: string;
  /** One line shown in lists. */
  tagline: string;
  /** Human-readable category shown to visitors, e.g. "Civic intelligence & geospatial". */
  category: string;
  /** Domain ids (see src/data/domains.ts). Unknown ids are auto-created as new domains. */
  domains: string[];
  status: ProjectStatus;
  /** Show in the home page "Selected Work" and the featured filter. */
  featured?: boolean;
  /** Lower number = earlier in Selected Work. Only used when featured. */
  featuredOrder?: number;
  /** 2-3 sentence introduction. */
  intro: string;
  /** The problem the project addresses. */
  problem?: string;
  /** Longer overview paragraph(s). */
  overview?: string;
  features?: string[];
  /** Technologies actually used. Free text; grouped by the registry. */
  technologies?: string[];
  /** Data sources the project reads from (only ones verified on the live site). */
  dataSources?: string[];
  architecture?: ArchitectureStep[];
  /** Optional. Omit when there is no public site. */
  liveUrl?: string;
  /** Optional. Omit when no public repository is published. */
  githubUrl?: string;
  /** Slugs of related projects. If omitted, related projects are derived from shared domains. */
  related?: string[];
  theme: ProjectTheme;
  /** Plain statement shown on the page when something is not public yet (e.g. hardware, link pending). */
  note?: string;
}

export interface ProjectImage {
  src: string;
  width: number;
  height: number;
  /** "cover" if the file is named cover.*, "logo" if logo.*, otherwise a screenshot. */
  kind: 'cover' | 'logo' | 'screenshot';
  alt: string;
}

/** A project after the registry has validated it and attached derived data. */
export interface Project extends ProjectInput {
  /** 1-based position in the registry. Used as the project number. */
  number: number;
  /** Two-letter-ish monogram derived from the name. */
  monogram: string;
  images: ProjectImage[];
  /** True when at least one real screenshot exists on disk. */
  hasScreenshots: boolean;
  relatedSlugs: string[];
  /** Resolved domain ids (unknown ids are kept and get synthesised metadata). */
  domainIds: string[];
}

export interface Domain {
  id: string;
  name: string;
  /** Short honest description of what the domain covers in this studio's work. */
  description: string;
  /** Accent used for the domain in lists and the Universe. */
  color: string;
}

export interface DomainWithProjects extends Domain {
  projectSlugs: string[];
  count: number;
}

export interface Capability {
  id: string;
  name: string;
  description: string;
  /** Domain-independent technology or approach this studio actually uses. */
  group: string;
}

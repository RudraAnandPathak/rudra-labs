# Rudra Labs — official website

**Technology Without Boundaries.** The home of every Rudra Labs project, built with Next.js (static export) and deployed on Cloudflare Pages. The contact form is a Pages Function writing to Cloudflare D1.

## Quick start

```bash
npm install
npm run dev            # http://localhost:3000
npm run check          # typecheck + lint + unit tests
npm run build          # static export to ./out
```

Preview the production build **with** the contact backend:

```bash
npm run db:migrate:local
npm run build && npm run pages:dev     # http://localhost:8788
npm run e2e                            # Playwright tests (npx playwright install chromium first)
```

## How it works

One file, `src/data/projects.ts`, is the single source of truth. Everything else is derived from it at build time: project numbers, counts, stats, featured list, archive filters, detail pages, the Universe graph, domain pages, the sitemap, related projects. Nothing hardcodes the number of projects.

| Doc | What it covers |
| --- | --- |
| [docs/ADDING_A_PROJECT.md](docs/ADDING_A_PROJECT.md) | Add project 16 (one entry + optional images) |
| [docs/PROJECT_DATA.md](docs/PROJECT_DATA.md) | Every registry field, domains, capabilities |
| [docs/ASSETS.md](docs/ASSETS.md) | Image folders, sizes, favicon, OG image |
| [docs/ENV.md](docs/ENV.md) | Environment variables and bindings |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Cloudflare Pages + D1 setup, reading messages |

## Honesty rules built into the code

- Sections with no data are hidden, never filled with invented text.
- A project without a screenshot shows artwork labelled "Placeholder · no screenshot yet".
- Links (live, GitHub) render only when present in the registry. `SITE.social` is empty until real profiles exist.
- The Engineering page lists a capability only if a project's `technologies` or `dataSources` contain evidence for it.

## Testing

`npm run check` runs `tsc`, ESLint and Vitest (registry logic, including a test that adding one entry updates counts, numbers and the Universe). `npm run e2e` drives the built site with Playwright: routes, console errors, menu, archive filters, every detail page, 404, Universe directory and 3D, reduced motion, mobile overflow, broken images, contact submission, SEO.

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Framer Motion · Three.js via React Three Fiber and drei · Lucide-ready · Cloudflare Pages, Pages Functions and D1. No auth, no other database.

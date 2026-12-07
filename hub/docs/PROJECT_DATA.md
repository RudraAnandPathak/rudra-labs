# Project data reference

Types live in `src/data/types.ts`; data in `src/data/projects.ts`, `domains.ts`, `capabilities.ts`.

- **ProjectInput**: slug, name, tagline, category, domains[], status, featured?, featuredOrder?, intro, problem?, overview?, features?, technologies?, dataSources?, architecture? ([{label, detail}]), liveUrl?, githubUrl?, related?, theme, note?.
- **theme**: `accent` (any CSS colour), `surface` (`dark` default or `paper`), `identity` (data, atmospheric, cartographic, engineering, enterprise, scientific, editorial, civic: changes the detail-page kicker, mono labelling and hero layout), `motif` (orbit, contour, blueprint, ledger, network, lattice, signal, route: generated placeholder artwork).
- **Domains**: 12 defined in `domains.ts`. A project may reference an id that is not defined; the registry synthesises a domain for it, so new categories need no component edits.
- **Related projects**: `related` if given, otherwise derived from shared domains.
- **Capabilities** (`capabilities.ts`): each lists `evidence` terms. A project is linked to a capability when its `technologies`/`dataSources` contain one of them (case-insensitive). Technologies matching no capability appear under "Also used".
- **Derived**: number, monogram, images, hasScreenshots, relatedSlugs, domainIds, portfolio stats, Universe graph.

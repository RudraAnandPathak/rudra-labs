# Adding a project (e.g. project 16)

1. Open `src/data/projects.ts` and append one object to `PROJECTS`. Its position gives it the next number automatically.
   ```ts
   {
     slug: 'my-new-project',            // lowercase-kebab, unique; also the image folder name
     name: 'MyNewProject',
     tagline: 'One line shown in lists.',
     category: 'Education technology',
     domains: ['education-technology'], // ids from src/data/domains.ts; unknown ids create a new domain automatically
     status: 'in-development',          // 'completed' | 'in-development' | 'archived'
     featured: false,                   // true (+ featuredOrder) to show on the home page
     intro: 'Two or three sentences.',
     liveUrl: 'https://…',              // optional
     githubUrl: 'https://github.com/…', // optional, omit if not public
     theme: { accent: '#5fd0de', identity: 'data', motif: 'network' },
   }
   ```
2. Optional: add screenshots to `public/images/projects/my-new-project/` (`01-home.webp`, `02-….webp`; `cover.*` and `logo.*` are also recognised). Without them a labelled placeholder is shown.
3. Run `npm run check && npm run build`. Done: the archive, counts, stats, filters, detail page, domain page, Universe node, related projects and sitemap all include it.

Optional fields (`problem`, `overview`, `features`, `technologies`, `dataSources`, `architecture`, `related`, `note`) simply hide their section when omitted. Validation fails the build on duplicate slugs, bad URLs and dangling `related` references.

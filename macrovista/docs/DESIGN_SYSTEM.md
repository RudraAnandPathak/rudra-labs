# MacroVista visual system (cinematic redesign)

**Principle:** visuals never change data. Colours, motion and the globe only present values that were already computed from the datasets.

## Tokens (`src/index.css`, `tailwind.config.js`)
RGB triples as CSS variables so Tailwind opacity works: `--ground` midnight navy, `--panel` dark blue-grey, `--ink` off-white, `--muted` silver, `--rule` fine borders, `--cyan` primary accent, `--violet` secondary, `--gain` emerald, `--loss` coral, `--amber`. Existing Tailwind class names (`bg-panel`, `text-muted`, `text-cobalt-deep`, `border-rule`) keep working; they now resolve to the dark palette. Print restores a light palette.

## Typography
Display: Familjen Grotesk (headings, large numbers). Body and data: IBM Plex Sans (new self-hosted package `@fontsource/ibm-plex-sans`, no runtime requests). Commentary: Source Serif 4. Tabular numerals everywhere.

## Atmosphere and surfaces
`.atmosphere` (two soft radial lights that drift slowly, a fine masked grid), `.noise` (3.5% fractal noise), `.surface` (panels), `.glass` (blur, used only on the sidebar, floating indicators and trade briefing), `.lit` (card lighting that follows the pointer).

## Motion (no animation library)
`src/components/motion.tsx`: `Reveal` (scroll reveal), `CountUp` (final value always present for assistive technology and tests), `usePointerLight`, `Skeleton`. Route change uses a CSS entrance; the navigation indicator slides between links. `prefers-reduced-motion` disables all animation, the globe stops rotating and draws static frames, and content is never hidden. Charts animate on entry (700-800 ms) except when motion is reduced.

## Module identities
`data-module` on the app root tints accent and ambient light: country (blue), inflation and timeline (amber), trade (teal), relationship map and scenarios (violet), predictive intelligence (indigo), risk (coral), reports (silver-blue), analyst (cyan with violet glow).

## Globe (`src/components/Globe.tsx`)
2D canvas orthographic projection with `d3-geo` (already a dependency); no WebGL or 3D library. Real boundaries from `public/data/map.json`. Arcs are the selected country's five largest reported export partners and five largest import partners from WITS data; particles travel in the trade direction. Arc ends are country centroids, not ports; arcs show who trades with whom, not shipping routes. Drag to rotate, click to select, camera eases to the selection; paused when off screen or in a hidden tab. Text alternative: the facts panel beside it and a country list.

## Not changed
Report HTML/PDF exports stay light (print) by design. All routes, datasets, the analyst endpoint and Cloudflare Pages Functions are unchanged.

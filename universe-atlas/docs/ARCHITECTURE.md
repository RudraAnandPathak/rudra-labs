# Architecture
- `src/app.js` — shell: hash router, menu, search, onboarding, position memory, lazy-loads the 3D scene only if WebGL exists.
- `src/scene3d.js` — Three.js atlas (unchanged architecture from v1; planet angles now from the ephemeris). Exposes `api`.
- `src/astro/ephemeris.js` — JPL Standish elements, Moon series, phases, seasons, oppositions, alt/az, habitable zone (Kopparapu 2013).
- `src/content/*` — sourced data (objects, exoplanets, journeys, missions, timeline, stellar, quiz, refs).
- `src/views/*` — one module per feature, code-split.
- `src/live.js` — NASA APIs with validation and honest fallbacks. `src/ui.js` — DOM helpers, storage, modal.
Routes: #solar-system|#milky-way|#local-group, #/menu, #/journeys[/id], #/scale, #/explorer, #/exoplanets, #/observatory, #/missions[/id], #/time[/epoch], #/quiz, #/tools[/x], #/about.

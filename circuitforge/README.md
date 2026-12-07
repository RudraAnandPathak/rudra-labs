# CircuitForge

**Design. Connect. Code. Simulate. Engineer.** — a Rudra Labs project.

CircuitForge is a browser-based electronics and embedded-systems workstation. This release (v0.1) delivers a fully working **Phase 1** (platform foundation) and a substantial **Phase 2** foundation (circuit engineering + simulation), with every later module present as an honestly labelled foundation page that already plugs into the same project data.

## What works today

| Area | Status |
|---|---|
| Dashboard (recent projects, stats from real data, simulation activity, recently used parts, categories, featured projects, 3D hero) | Working |
| Project management (create / open / rename / duplicate / delete, JSON import & export with validation, autosave to browser storage) | Working |
| Component registry — 130 parts across 11 categories, each with pins, electrical data, compatibility, simulation status (full / partial / visual) | Working |
| Circuit Studio — drag & drop, zoom/pan, grid snap, rotate, pin-to-pin wiring, multi-select & box select, undo/redo, copy/cut/paste/duplicate, properties, keyboard shortcuts, resizable panels | Working |
| Views — schematic, breadboard-style and PCB-oriented skins of the same circuit | Working (breadboard strip connectivity and PCB routing not yet) |
| Simulation — MNA DC operating point, transient (RC), piecewise-linear diodes/LEDs/Zeners, behavioural logic gates, regulators, board rails & GPIO, meters | Working |
| Safety checks — LED/resistor/fuse over-rating, GPIO current limits, module over/under-voltage, regulator dropout & heat, shorts, 5 V → 3.3 V logic mismatch, shorted rails, unpowered parts | Working |
| Exports — project JSON, circuit SVG, BOM CSV, project documentation (Markdown) | Working |
| 16 engineering calculators with SI-prefix input | Working |
| Microcontroller Lab — pinout explorer with capability filters, caveats, electrical constraints, live connections and saved pin modes | Working |
| Project Library — 6 guided templates including the spec's Smart Environmental Monitoring System | Working |
| CircuitForge Intelligence (Gemini) — client + server function, labelled-claims prompt | Working when deployed with `GEMINI_API_KEY` |
| Cloud sync (Cloudflare D1) | Working when deployed with a D1 binding |
| Code Studio, Sensor Lab, Robotics, Drone, IoT Cloud, PCB Studio, Academy, Hardware Bridge | Foundation pages (Phases 3–10) |

## Stack

React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · Zustand 5 · Zod 4 · Three.js + React Three Fiber + drei · lucide-react. Backend: Cloudflare Pages Functions + D1. AI: Google Gemini (REST `generateContent`, server-side key).

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173 (frontend only; AI/sync show "server not available")
npm test           # 36 unit/integration tests (solver, ERC, calculators, templates)
npm run build      # typecheck + production build into dist/
```

To run with the server functions locally:

```bash
npm run build
echo 'GEMINI_API_KEY=your-key' > .dev.vars          # never commit
npx wrangler d1 execute circuitforge --local --file=db/schema.sql
npx wrangler pages dev dist
```

## Deploy to Cloudflare Pages

```bash
npx wrangler d1 create circuitforge                 # copy the database_id into wrangler.toml
npx wrangler d1 execute circuitforge --remote --file=db/schema.sql
npm run build
npx wrangler pages deploy dist --project-name circuitforge
npx wrangler pages secret put GEMINI_API_KEY --project-name circuitforge
# optional: set GEMINI_MODEL as a Pages variable (default gemini-3.6-flash)
```

The `functions/` folder is picked up automatically by `wrangler pages deploy`.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — modules, unified project model, solver design
- [docs/PROGRESS.md](docs/PROGRESS.md) — requirement-by-requirement status for all 10 phases
- [docs/API.md](docs/API.md) — server endpoints
- [docs/DB_SCHEMA.md](docs/DB_SCHEMA.md) — D1 schema and the project JSON model
- [docs/TESTING.md](docs/TESTING.md) — what is tested and how
- [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) — limitations and technical debt

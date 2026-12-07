# Architecture

## Principle: one project model

Every module reads and writes a single `Project` object (`src/types/project.ts`):

```
Project
├── circuit      components[] (type, ref, x, y, rotation, props) + wires[] (pin → pin)
├── board        primaryBoard (derived from the circuit), pinModes, serialBaud
├── code[]       firmware files (Phase 3 editor)
├── simulations[] run log (kind, outcome, counts)
├── sensorReadings[], iot[], pcb, docs
└── schemaVersion — bump + migrate on shape changes
```

Circuit Studio edits `circuit`; the store re-derives `board.primaryBoard` on every edit; the Microcontroller Lab reads the circuit's netlist to show live connections and writes `board.pinModes`; the documentation exporter and the AI context are generated from the same object. Later modules attach to fields that already exist, so no restructuring is needed.

## Source layout

```
src/
  types/project.ts         unified data model
  registry/                component registry (types, helpers, boards, modules, basic) — add parts with registerComponent()
  lib/geometry.ts          symbol sizes, pin positions, rotation, routing, free-spot placement
  lib/validate.ts          Zod schema for import/sync; drops unknown parts and dangling wires
  lib/api.ts               client for /api (health, projects, ai)
  store/projects.ts        Zustand store: projects, history (undo/redo, gesture batching), persistence
  sim/netlist.ts           union-find netlist (wires + internal ties: grounds, equal board rails)
  sim/solver.ts            MNA solver: DC + transient, device models, safety checks
  sim/erc.ts               static electrical rule check (runs on every edit)
  calc/                    calculators (pure functions) + SI parsing/formatting
  features/
    dashboard, projects, studio (Canvas, Symbols, Palette, Inspector, SimPanel, actions, exporters),
    library, calculators, mcu (Pinout Lab), templates, ai, roadmap (foundation pages)
  three/ComponentViewer    procedural 3D models (lazy-loaded chunk)
functions/                 Cloudflare Pages Functions: /api/health, /api/projects[/:id], /api/ai
db/schema.sql              D1 schema
```

## Component registry

`ComponentDef` carries pins (id, name, kind, functions, side, caveat note), operating range, electrical table, compatibility notes, `simSupport` (`full` | `partial` | `visual`) with a user-visible `simNote`, an optional `sim` model, a schematic symbol kind, a 3D model kind and editable `propSpecs`. Pin layout is automatic, so a new module needs only data. Datasheets are linked as a search query rather than a guessed vendor URL.

## Solver

Modified Nodal Analysis in Norton form — every source in the registry has a finite internal resistance, so the system is a conductance matrix `G·v = i` solved by Gaussian elimination with partial pivoting and a 1e-12 S `gmin` on each node.

| Device | Model |
|---|---|
| R, load, inductor (DC), switch, ammeter, fuse | conductance |
| Battery / supply / solar / board rails / GPIO outputs | Norton source (V, R_int) |
| Diode / LED / Zener | piecewise-linear (off · on: Vf + R_on · Zener breakdown), state iteration |
| Logic gates, logic input | behavioural 5 V output through 50 Ω, thresholds at 2.5 V, iterated with diodes |
| Regulators | regulating / dropout (out = in − dropout) / off |
| Sensor modules | resistive load equal to rated supply current |
| Capacitor | open (DC); backward-Euler companion model (transient) |
| LDR | R = 15 kΩ · (lux/10)^−0.7 |

Nets not reachable from ground through conducting devices are reported as floating rather than as 0 V. Post-processing produces per-part V/I/P, meter readings and the safety messages.

## Persistence & security

- Browser: Zustand `persist` to `localStorage` through a non-throwing adapter; the header shows when storage is unavailable.
- Server: D1 keeps the newest copy (`ON CONFLICT … WHERE excluded.updated_at >= …`); ids, sizes and shape are validated.
- The Gemini key lives only in the Pages Function environment. Request size, history length and context length are capped.
- Imported files are parsed with Zod; unknown part types and wires to missing parts are dropped with warnings.

## Extending

- New part → add a `module({...})` entry in `src/registry/*` (or call `registerComponent`).
- New simulated behaviour → add a `SimModel` variant and a case in `simulate()` stamping + post-processing.
- New module → add a route in `app/router.ts`, a nav item in `app/nav.ts`, and read/write `Project` fields through `useProjects`.

# Testing

`npm test` (Vitest) — 36 tests, all passing on 2026-12-04.

- `src/sim/solver.test.ts` — voltage divider, LED current, LED without resistor (error), reverse LED, Arduino GPIO → LED, AND gate truth, AMS1117 regulation and dropout, 3.3 V module over-voltage, RC transient at τ, ERC (5 V ECHO into ESP32, shorted rails), number formatting.
- `src/calc/calculators.test.ts` — SI parsing (incl. 4k7), E24 rounding, all 16 calculators present, Ohm's law solving, LED resistor, divider (loaded/unloaded), series/parallel, colour code, RC, capacitor energy/series, PWM register value, 555, battery, duty-cycled power, regulator heat.
- `src/features/templates/templates.test.ts` — every template builds, passes schema validation, has no ERC errors/warnings and simulates without errors.

Manual/browser checks (headless Chrome, 1440×900 and 390×844): dashboard, project creation dialog, palette add, pin-to-pin wiring by drag and by click-click, Run DC, live mode, undo/redo, copy/paste, delete, drag-move, rotate, reload persistence, all three views, transient plot, library + 3D viewer, calculators, Pinout Lab, assistant offline state, foundation pages. No page errors.

Not yet covered: component tests for React UI, server functions against a local D1 (`wrangler pages dev`), live Gemini calls.

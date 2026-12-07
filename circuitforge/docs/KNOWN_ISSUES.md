# Known issues & technical debt

- Breadboard view is a visual skin; connections are made with wires only.
- PCB view is a preview (pads and straight traces), not a PCB editor; no Gerber export exists and none is faked.
- BJTs, MOSFETs, op-amps, comparators, relays' contacts, motor drivers and sensor outputs are not simulated (labelled visual/partial).
- Regulators do not draw their input current from the source; linear-regulator heat is computed from output current.
- Inductors are DC shorts only; no transient inductance.
- Logic gates have no propagation delay; flip-flops and counters are not implemented.
- Sensor module loads assume their rated current at 5 V (or nearest in-range voltage).
- Wires route automatically (H–V–H); there are no manual waypoints yet.
- Board pin headers for Teensy 4.0, Seeed XIAO and Nucleo are simplified and flagged in the UI.
- 3D models are procedural approximations, not manufacturer CAD.
- No authentication: a deployed server with D1 is a single shared workspace (see API.md).
- No per-user rate limiting on `/api/ai`; consider Cloudflare rate-limiting rules.
- The 3D chunk is ~950 kB (lazy-loaded); could be reduced by dropping drei.
- `GEMINI_MODEL` default `gemini-3.6-flash` was chosen from Google's deprecation page on 2026-12-04 (2.5-flash is deprecated); review periodically.

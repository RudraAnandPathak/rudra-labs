# Design

Premium GovTech look, deliberately unlike a conventional government portal.

**Palette (from the brief):** Midnight Navy `#101B35`, Royal Blue `#315ECA`, Electric Blue `#548BFF`, Cyan `#48C6D9`, Soft Background `#F5F7FB`, White, Charcoal `#252D3B`. Status colours (ok, warn, bad, info) are separate and always paired with an icon and a word. Dark surfaces use a cyan focus ring; light surfaces use electric blue.

**Type:** Manrope (variable) for Latin and Noto Sans Devanagari for Hindi, self-hosted. Hindi gets looser line-height and no negative tracking.

**3D:** React Three Fiber, lazy-loaded (`next/dynamic`, `ssr:false`). Hero: low-poly skyline with a central beacon, subtle pointer parallax. Service network: 8 category nodes around a hub, built from `categoryCounts()`, click to filter. Both fall back to static gradients/lists when WebGL is missing or on narrow screens, and stop animating under `prefers-reduced-motion`. The category list beside the network is the accessible, keyboard path to the same destinations. Cards use CSS 3D tilt (disabled for reduced motion and touch).

**Motion:** one entrance on the hero and a short page transition; no scattered effects.

**Accessibility:** skip link; visible focus; 44px minimum targets; labels on every control; live regions for results; keyboard-operable everything; high-contrast and large-text settings (stored locally); bilingual UI with `lang` switched on `<html>`; axe (WCAG 2.0/2.1 A and AA) run on every page in CI-style e2e.

**Favicon:** unique to CivicResolve (navy rounded square, blue "C" arc, cyan network nodes): `app/icon.svg`, `favicon.ico`, `apple-icon.png`.

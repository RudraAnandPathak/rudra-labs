# OrbitWatch

Live satellite and space-debris tracker — a Rudra Labs project.

Every active satellite (and, on demand, three major debris fields) drawn on a 3D Earth with a real day/night terminator. Click any dot to see where it is, its orbit, and when it passes over your city. Browse the last 30 days of launches, share links to any satellite or launch, and ask **Orbit**, the Gemini-powered AI analyst.

- **Stack:** Cloudflare Pages (static site + Pages Functions) · Workers KV · three.js · satellite.js (SGP4) · Google Gemini (free tier)
- **Data:** [CelesTrak](https://celestrak.org) GP orbital elements (OMM JSON) and SATCAT
- **No third-party services** other than CelesTrak (public data) and Gemini (approved).

## Quick start

```bash
npm install
npm test                 # 27 unit tests
npm run build
```

Deploy: see [docs/DEPLOY.md](docs/DEPLOY.md) — about 5 minutes (create a KV namespace, paste its id into `wrangler.toml`, set the `GEMINI_API_KEY` secret, deploy).

## Local development (offline)

```bash
cp .dev.vars.example .dev.vars          # add your Gemini key; optionally enable the mock
node scripts/mock-celestrak.mjs &       # synthetic orbit data, only for local testing
npm run pages:dev                       # http://127.0.0.1:8788
```

## Project docs

| Doc | What it covers |
|---|---|
| [REQUIREMENTS](docs/REQUIREMENTS.md) | Mandatory vs. recommended features, acceptance criteria |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | Components, data flow, caching, free-tier budget |
| [API](docs/API.md) | Every endpoint, parameters, responses |
| [DEPLOY](docs/DEPLOY.md) | Step-by-step Cloudflare deployment |
| [TESTING](docs/TESTING.md) | Automated + manual test record |
| [PROGRESS](docs/PROGRESS.md) | Build tracker |
| [KNOWN_ISSUES](docs/KNOWN_ISSUES.md) | Limitations and tech debt |

## Credits & licences
Orbital data © CelesTrak (Dr T.S. Kelso), used under its usage policy. Earth textures: NASA Blue Marble / Black Marble (public domain), via the three-globe example assets (MIT, see `docs/THIRD_PARTY_three-globe-LICENSE.txt`). Fonts: Unbounded and Hanken Grotesk (SIL OFL), self-hosted via Fontsource.

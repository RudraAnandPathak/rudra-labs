# AegisGrid — Global Infrastructure & Critical Systems Intelligence

**Rudra Labs · Project 06.** A research platform for the infrastructure that powers, connects and sustains the world: electricity, transport, water and sanitation, and digital connectivity. It covers 217 economies and draws on 53 validated open datasets. Every figure shows its source, unit, year and collection date.

No accounts, no logins, no tracking and no API keys. It is built entirely on Cloudflare: Pages for static hosting, Pages Functions, the edge Cache API and Workers AI.

## Modules

| # | Module | Route |
|---|---|---|
| 00 | Dashboard (interactive globe of power plants and cable connections; world indicator previews; dataset inventory) | `/` |
| 01 | Infrastructure Atlas (9 layers, power-plant filters, choropleth overlay, feature inspector) | `/atlas` |
| 02 | Energy | `/energy` |
| 03 | Transport | `/transport` |
| 04 | Water & Sanitation | `/water` |
| 05 | Digital Observatory | `/digital` |
| 06 | Infrastructure Development Tracker (World Bank projects + live search) | `/projects` |
| 07 | Country Profiles & comparison | `/countries`, `/countries/:iso3` |
| 08 | Accessibility Index (experimental) | `/access` |
| 09 | Correlation Lab | `/correlation` |
| 10 | Historical Explorer | `/history` |
| 11 | Report Studio (PDF and CSV) | `/reports` |
| 12 | Research Assistant (retrieval-first, Workers AI optional) | `/assistant` |
| 13 | Data Observatory | `/data` |
| 14 | Methodology | `/methodology` |

## Quick start

Requires **Node.js 22.22.2 or newer within Node 22** (`nvm use` reads `.nvmrc`).

```bash
npm ci
npm run build                      # type-check + Vite build → dist/
npx wrangler pages dev dist        # site + Functions at http://localhost:8788 (no AI binding locally)
```

Refreshing the data (optional; the snapshots are already in `public/data`):

```bash
pip install -r pipeline/requirements.txt
npm run data                       # ≈10 s with a warm cache; downloads ~200 MB on a cold cache
python3 scripts/gen_data_sources.py
```

To deploy, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Nothing is published automatically.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Data source catalogue](docs/DATA_SOURCES.md) (generated)
- [Methodology](docs/METHODOLOGY.md)
- [API](docs/API.md)
- [Testing](docs/TESTING.md) and [Test results](docs/TEST_RESULTS.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Environment variables](docs/ENVIRONMENT.md)
- [Known limitations](docs/KNOWN_LIMITATIONS.md)
- [Release audit](docs/RELEASE_AUDIT.md)

## Data licences

The data comes from:

- World Bank WDI and Projects (CC BY 4.0)
- Our World in Data / Ember / Energy Institute (CC BY 4.0)
- WRI Global Power Plant Database (CC BY 4.0)
- OurAirports (public domain)
- Natural Earth (public domain)
- Wikidata (CC0)
- NASA GIBS (acknowledgement requested)

Attribution appears under every chart and map.

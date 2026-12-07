# Cosmic Window — a website built on live NASA data

A static website (plain HTML, CSS and JavaScript — no build step, no frameworks) with a 3D, star-inspired look and four live sections and a game:

| Section | Source | API key? |
|---|---|---|
| Astronomy Picture of the Day (with date picker + random) | `science.nasa.gov/wp-json/wp/v2/apod-basic` | No |
| Asteroids passing Earth this week (stats, sortable by distance, hazard filter) | NASA NeoWs `api.nasa.gov/neo/rest/v1/feed` | Yes (`DEMO_KEY` works) |
| Earth from a million miles away (latest EPIC images, pick a time) | `api.nasa.gov/EPIC/api/natural`, falls back to `epic.gsfc.nasa.gov/api/natural` | Yes / No |
| NASA Image Library search | `images-api.nasa.gov/search` | No |
| **Asteroid Defender** (game) | Uses the NeoWs asteroid data above | No extra calls |

## Run it locally

Open a terminal in this folder and start any static server, for example:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000. (Opening `index.html` by double-clicking also mostly works, but a server is more reliable.)

## Put it online (free)

- **GitHub Pages:** push these files to a repo → Settings → Pages → deploy from the `main` branch.
- **Netlify / Cloudflare Pages / Vercel:** drag-and-drop this folder, or connect the repo. No build command; publish directory is the folder root.

## API key

The site uses NASA's shared `DEMO_KEY` by default (roughly 30 requests/hour per visitor IP). Get a free personal key at https://api.nasa.gov and enter it with the **API key** button — it's stored only in that visitor's browser (localStorage).

Do **not** hard-code a personal key into `app.js` if the repo is public: anything in front-end JavaScript is visible to everyone. If the site gets real traffic, add a tiny server-side proxy (e.g. a Cloudflare Worker) that holds the key and caches responses.

## Important API changes (as of Nov 2026)

- **APOD moved.** NASA migrated APOD to `science.nasa.gov` in Sept 2026. The old `api.nasa.gov/planetary/apod` now returns a NASA-logo placeholder and is being archived on **1 Dec 2026**. This site already uses the new endpoint:
  - latest: `apod-basic?per_page=1` (returns a list)
  - specific date: `apod-basic/YYMMDD` (returns one object; 404 if no entry)
  - `?date=` is silently ignored — don't use it.
  - `hdurl` is the media URL; `url`/`permalink` are the article page; `explanation`/`credit` are HTML (the site converts them to plain text safely).
- **Mars Rover Photos API is archived** — not used here.
- **Earth (Landsat) API is archived** — replaced by Earthdata GIBS.

## Verification status

- **Checked against the live NASA servers (22 Nov 2026):** the APOD, NeoWs, EPIC and Image Library responses all have the field names and shapes this site reads. The real APOD text has no `<p>` tags (blocks are separated by `<br><br>`), and the site handles that.
- **Not yet checked:** whether NASA allows these calls from a browser on *your* domain (CORS). Deploy, open the site, and confirm all four sections fill in. If only the APOD section fails with "Couldn't reach NASA", that endpoint is blocking browser calls and APOD needs a small proxy (e.g. a Cloudflare Worker).

## Asteroid Defender (the game)

An arcade shooter on a canvas, built on the live asteroid feed: each falling rock is one of this week's real asteroids. Its **size** comes from its real diameter, its **fall speed** from its real velocity, and **potentially hazardous** ones are red and worth double points. Big rocks split into fragments, waves get faster, and the ship gains double and triple shot at waves 3 and 6.

- Controls: mouse or finger to steer, or ← → / A D. The ship fires automatically. P or Esc pauses.
- Pauses automatically when you scroll away or switch tabs. Best score is saved in the visitor's browser.
- If the NASA feed hasn't loaded, it falls back to practice rocks so it's still playable.

## Design notes

- **3D starfield** (`scene.js`): thousands of stars with real x/y/z, perspective-projected on a canvas. The mouse moves the camera (near stars shift more, giving real parallax) and scrolling flies you forward, stretching stars into warp streaks. A few bright stars get glow and diffraction spikes.
- **Hero planet** (`scene.js`): a lit, banded gas giant with a tilted ring system and two moons, depth-sorted so the rings pass behind and in front of the sphere. It tilts toward the cursor.
- **Asteroid radar** (`app.js`): the NeoWs data drawn as a tilted disc around Earth, on a log scale with the Moon's orbit as the 1 LD ring. A beam sweeps round, dots flash as it passes, hovering a dot or a table row highlights it. (The feed has distances but not orbital positions, so each asteroid's angle around the disc is arbitrary but stable.)
- **Glass UI** (`styles.css`, `fx.js`): frosted panels with a cursor-following glow, 3D tilt with glare on cards, scroll-reveal, active nav pill, scroll-progress bar, live feed-status chips.
- **Accessibility:** visitors who prefer reduced motion get a still starfield and planet, no tilt or reveal animations, and no EPIC autoplay. The radar has a text summary and the same data is in the table below it.

## Files

- `index.html` — page structure
- `styles.css` — theme, layout, glass panels, responsive rules
- `scene.js` — starfield and hero planet (canvas)
- `fx.js` — tilt, spotlight, scroll reveal, nav, progress
- `game.js` — Asteroid Defender
- `app.js` — all NASA data fetching and rendering, plus the asteroid radar. API text is never injected as HTML.

Not affiliated with or endorsed by NASA. NASA imagery is generally public domain, but some APOD images are copyrighted by their photographers — the credit line is shown with each one.

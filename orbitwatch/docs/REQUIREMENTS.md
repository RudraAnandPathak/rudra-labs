# OrbitWatch — Master requirements

Rudra Labs project. Approved 2026-12-04. Stack constraint: Cloudflare only (Pages, Functions, KV); Google Gemini approved for the AI analyst. No paid dependencies.

## Mandatory (v1)

| ID | Requirement | Acceptance criteria | Status |
|---|---|---|---|
| M1 | Live 3D globe | All active satellites drawn on a 3D Earth, positions computed with SGP4 from current CelesTrak GP data; day/night terminator follows the real Sun | Done |
| M2 | Category layers | Toggle: space stations, India (ISRO, by SATCAT owner IND/ISRO), Starlink, other megaconstellations, navigation, weather & Earth observation, other active, debris fields (loaded on demand) | Done |
| M3 | Orbit-type filter | All / LEO / MEO / GEO / HEO | Done |
| M4 | Search | By name or NORAD number; keyboard navigable; numbers not on the globe are looked up in the catalogue | Done |
| M5 | Detail panel | Altitude, speed, lat/lon, look angle from user location, orbit type, period, inclination, perigee/apogee, eccentricity, launch date/site, owner, element-set age warning; orbit ring + ground track on the globe | Done |
| M6 | Pass predictor | User location via browser GPS or city picker (Indian cities first); next 72 h of passes above 10°, rise/set direction, max elevation, duration, naked-eye visibility (object sunlit + sky dark); GEO handled | Done |
| M7 | Ask Orbit (AI) | Gemini chatbot answering any question, grounded with live context (selected object, user location, ISS passes); key held only as a Pages secret | Done |
| M8 | Time controls | Pause, 1×, 1 min/s, 10 min/s, 1 h/s, back to now | Done |
| M9 | Unique favicon | Own favicon (SVG + PNG + apple-touch icon), unique to OrbitWatch | Done |
| M10 | Responsive + accessible | Works at 390 px wide (bottom sheets), keyboard focus visible, reduced motion respected | Done |
| M11 | CelesTrak fair use | Server-side cache; no group downloaded more than once per 2 h; back-off on errors | Done |

## Added to v1 by request (2026-12-04)

| ID | Requirement | Acceptance criteria | Status |
|---|---|---|---|
| A1 | Launch timeline | Launches catalogued in the last 30 days, grouped by date, with vehicle/payload name, launch site, owners, object counts; selecting one highlights its objects on the globe | Done |
| A2 | Shareable links | `/s/<NORAD>` and `/l/<YYYY-NNN>` with Open Graph preview cards; the app URL also keeps `?sat=` / `?launch=` state | Done |

## Recommended (not built — v1.1 candidates)
- Hindi + English interface.
- Conjunction (close-approach) highlights using CelesTrak SOCRATES.
- Launch timeline older than 30 days.
- Watchlist / favourites saved per browser.

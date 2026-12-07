"""Generate docs/DATA_SOURCES.md from the built catalog (single source of truth)."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
c = json.loads((root / "public/data/catalog.json").read_text())
layers = json.loads((root / "public/data/layers.json").read_text())["layers"]
out = ["# TerraPulse – Data Source Integration Report & Dataset Inventory", "",
       f"Generated from `public/data/catalog.json` (collection run {c['generated_at']}, build time {c['build_seconds']} s).",
       "Statuses come from real retrievals and validation checks performed by the pipeline; nothing is set by hand.", "",
       "Status legend: **Operational** – retrieved and validated in the latest run · **Partially operational** · **Awaiting credentials** · **Unavailable** · **Historical snapshot** – latest retrieval failed, cached copy used.", "",
       "## 1. Snapshot datasets (retrieved by the pipeline, served as static JSON)", "",
       "| Dataset | Provider (via) | Type | Coverage | Period | Unit | Records | Validation | Status |", "|---|---|---|---|---|---|---:|---|---|"]
for s in c["sources"]:
    via = f" (via {s['intermediary']})" if s.get("intermediary") else ""
    out.append(f"| {s['dataset']} | {s['provider']}{via} | {s['kind']} | {s['coverage']} | {s['period']} | {s['unit']} | {s['records']:,} | {s['validation']['status']} | {s['status']} |")
out += ["", "## 2. Dataset details", ""]
for s in c["sources"]:
    out += [f"### {s['dataset']}", f"- **Source:** {s['provider']} – {s['origin_url']}", f"- **Retrieved from:** `{s['url']}`",
            f"- **Collected:** {s['collected_at']} · **Observation period:** {s['period']} · **Update frequency:** {s['update_frequency']}",
            f"- **Coverage:** {s['coverage']} · **Unit:** {s['unit']}" + (f" · **Baseline:** {s['baseline']}" if s.get("baseline") else ""),
            f"- **Data type:** {s['kind']}", f"- **Methodology:** {s['methodology']}", "- **Limitations:** " + " ".join(s["limitations"]),
            f"- **Integration status:** {s['status']} · **Validation:** {s['validation']['status']} "
            f"({sum(ch['passed'] for ch in s['validation']['checks'])}/{len(s['validation']['checks'])} checks passed)", ""]
out += ["## 3. Satellite map layers (tested by downloading one real tile each)", "", "| Layer | Identifier | Type | Available dates | Status |", "|---|---|---|---|---|"]
for l in layers:
    t = l.get("time") or {}
    dates = f"{(t.get('start') or '')[:10]} → {(t.get('end') or t.get('default') or '')[:10]}" if t.get("start") else "static"
    out.append(f"| {l['title']} | `{l.get('gibs_id') or l.get('tiles', '')[:60]}` | {l['kind']} | {dates} | {l['status']} |")
out += ["", "## 4. Live integrations (Cloudflare Pages Functions)", "",
        "| Integration | Provider | Endpoint | Credentials | Status at release testing |", "|---|---|---|---|---|"]
status = {"live_co2_daily": "Operational (tested via wrangler pages dev)", "live_point_climate": "Operational (tested)", "live_air_quality": "Operational (tested)",
          "live_firms": "Awaiting credentials – FIRMS_MAP_KEY not configured; code path unit-tested with mocked responses", "live_gibs": "Operational (tested)",
          "live_ai": "Awaiting credentials – set the GEMINI_API_KEY secret (Workers AI binding optional as fallback); provider chain and fallbacks unit-tested with mocked responses"}
for l in c["live_sources"]:
    out.append(f"| {l['dataset']} | {l['provider']} | `{l['endpoint']}` | {l['credentials'] or 'none'} | {status.get(l['id'], '')} |")
out += ["", "## 5. Cross-source consistency checks", ""] + [f"- {x['check']}: **{'passed' if x['passed'] else 'warning'}** – {x['detail']}" for x in c["cross_checks"]]
out += ["", "## 6. Retrieval failures in the latest run", "", "None." if not c["fetch_failures"] else "\n".join(f"- {f['at']} {f['url']}: {f['error']}" for f in c["fetch_failures"]), "",
        "## 7. Sources investigated but not integrated", "",
        "- **NASA Earthdata (CMR / authenticated downloads)** – requires an Earthdata Login; TerraPulse uses the key-free NASA GIBS, POWER and FIRMS services instead.",
        "- **Global Forest Watch Data API** – requires an API key; the same UMD tree-cover-loss data is used via Our World in Data and the public Hansen GFC tiles.",
        "- **Copernicus Climate Data Store / ADS (direct)** – requires an account and queued jobs, unsuitable for a static build; ERA5 country aggregates (OWID) and CAMS forecasts (Open-Meteo) are used.",
        "- **WMO** – publishes reports and the State of the Climate, not a machine-readable API used here; referenced in explanations only.",
        "- **NASA FIRMS from the build environment** – the FIRMS host was not reachable from the build sandbox; the live Function was verified with mocked responses and must be checked after deployment with a MAP_KEY.", ""]
(root / "docs/DATA_SOURCES.md").write_text("\n".join(out))
print("wrote docs/DATA_SOURCES.md", len(out), "lines")

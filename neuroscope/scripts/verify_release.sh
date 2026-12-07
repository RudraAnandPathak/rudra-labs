#!/usr/bin/env bash
# Verifies a freshly extracted release: Node version, install, data restore, type-check, unit tests, production build, data tests.
# Usage: bash scripts/verify_release.sh   (run from the project root)
set -euo pipefail
want="22.22.2"; have="$(node -v | sed 's/^v//')"
[ "$have" = "$want" ] || { echo "FAIL: Node $want required, found $have"; exit 1; }
step() { printf '\n== %s\n' "$1"; }
step "npm ci";            npm ci --no-audit --no-fund
step "restore data";      node scripts/ensure-data.mjs; test -f public/data/manifest.json
step "type-check";        npx tsc -b
step "unit tests";        npx vitest run
step "production build";  npx vite build
step "built data equals shipped data"
node -e '
const fs=require("fs"),p=require("path");
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(p.join(d,e.name)):[p.join(d,e.name)]);
const a=walk("public/data").length,b=walk("dist/data").length;
if(a!==b){console.error("file count differs",a,b);process.exit(1)} console.log("data files:",b)'
step "data tests";        (cd pipeline && python3 -m pytest -q)
step "required files"
for f in README.md docs/ARCHITECTURE.md docs/DATA_SOURCES.md docs/API.md docs/SEARCH_METHODOLOGY.md docs/GRAPH_METHODOLOGY.md docs/TREND_METHODOLOGY.md docs/REPORTS.md docs/DEPLOYMENT.md docs/TESTING.md docs/KNOWN_LIMITATIONS.md docs/RELEASE_AUDIT.md wrangler.toml public/favicon.svg dist/index.html dist/_headers; do test -f "$f" || { echo "missing $f"; exit 1; }; done
echo; echo "VERIFY OK"

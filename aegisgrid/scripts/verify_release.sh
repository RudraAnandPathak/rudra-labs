#!/usr/bin/env bash
# Full release verification. Every step runs for real; the script stops at the first failure.
# Output of each step is kept in test-results/logs/NN-name.log together with its exact command and exit code.
#
# Usage:  bash scripts/verify_release.sh      (project root, Node >=22.22.2 <23)
# Needs:  Python 3.11+ with pipeline/requirements.txt, `pip install playwright` + Google Chrome (channel "chrome"),
#         poppler-utils (pdftotext, pdfimages, pdfinfo).
set -uo pipefail
cd "$(dirname "$0")/.."
node -e 'const [a,b,c]=process.versions.node.split(".").map(Number); if(a!==22||b<22||(b===22&&c<2)){console.error("Node "+process.version+" is not >=22.22.2 <23");process.exit(1)}' || exit 1

LOGS=test-results/logs
rm -rf test-results && mkdir -p "$LOGS" test-results/downloads test-results/screens
N=0; SUMMARY=test-results/verification-summary.txt
{ echo "AegisGrid release verification"; echo "node $(node -v), npm $(npm -v), $(python3 --version), $(uname -sr)"; echo "started $(date -u +%FT%TZ)"; echo; } > "$SUMMARY"

run() { # run "<name>" <command...>
  local name=$1; shift; N=$((N+1)); local f; f=$(printf '%s/%02d-%s.log' "$LOGS" "$N" "$name")
  printf '\n== %s\n   $ %s\n' "$name" "$*"
  { echo "\$ $*"; echo; } > "$f"
  if "$@" >> "$f" 2>&1; then rc=0; else rc=$?; fi
  echo "exit code: $rc" >> "$f"
  tail -n 6 "$f" | sed 's/^/   | /'
  printf '%-28s exit=%s   $ %s\n' "$name" "$rc" "$*" >> "$SUMMARY"
  [ "$rc" -eq 0 ] || { echo "FAILED: $name (see $f)"; exit "$rc"; }
}

[ -d node_modules ] && rm -rf node_modules          # genuinely clean install
run npm-ci          npm ci
run npm-audit       npm audit
run npm-ls          npm ls
run typescript      npx tsc -b
run vitest          npx vitest run
run pytest          bash -c 'cd pipeline && python3 -m pytest -q'
run build           npm run build

# Cloudflare Pages Functions + browser tests run against the production build, without the AI binding
# (Workers AI cannot be emulated offline; the AI-configured path is covered by tests/server).
[ -f wrangler.toml ] && mv wrangler.toml "/tmp/aegis-wrangler.toml.$$"
cleanup() { [ -n "${SRV:-}" ] && kill "$SRV" 2>/dev/null; [ -f "/tmp/aegis-wrangler.toml.$$" ] && mv "/tmp/aegis-wrangler.toml.$$" wrangler.toml; }
trap cleanup EXIT
npx wrangler pages dev dist --port 8790 --compatibility-date 2026-11-01 > "$LOGS/wrangler-dev.log" 2>&1 &
SRV=$!
for _ in $(seq 1 60); do curl -sf localhost:8790/api/status >/dev/null && break; sleep 1; done
curl -sf localhost:8790/api/status >/dev/null || { echo "dev server did not start"; exit 1; }

run functions-http  python3 tests/e2e/functions_check.py http://127.0.0.1:8790
run e2e-browser     python3 tests/e2e/browser_test.py http://127.0.0.1:8790
run e2e-independent python3 tests/e2e/independent_checks.py http://127.0.0.1:8790
run e2e-loading     python3 tests/e2e/perf_check.py http://127.0.0.1:8790
echo; echo "ALL VERIFICATION STEPS PASSED" | tee -a "$SUMMARY"; echo "finished $(date -u +%FT%TZ)" >> "$SUMMARY"

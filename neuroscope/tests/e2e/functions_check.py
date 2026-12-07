"""HTTP checks of the Cloudflare Pages Functions and static headers. Usage: functions_check.py http://127.0.0.1:8790"""
import json, sys, urllib.request, urllib.error
BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:8790"
fails = []; n = 0

def call(method, path, body=None, headers=None, raw=None):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(BASE + path, data=data, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=40) as r: return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read()
    except urllib.error.HTTPError as e: return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read()

def check(name, cond, info=""):
    global n; n += 1
    if not cond: fails.append(f"{name} {info}"); print("FAIL", name, info)
    else: print("ok  ", name)

J = {"Content-Type": "application/json"}
ev = {"id": 1, "title": "A paper about graphene", "authors": "A. Author", "year": 2020, "venue": "J. Test", "doi": "10.1000/x1", "kind": "primary study",
      "text": "We measured the thermal conductivity of suspended graphene and report a value near 5000 W/mK in our samples."}

s, h, b = call("GET", "/api/status"); check("status 200", s == 200 and json.loads(b)["ok"] is True)
check("status has no-store + nosniff", h.get("cache-control") == "no-store" and h.get("x-content-type-options") == "nosniff", str(h))
check("status exposes no secret", b"key" not in b.lower().replace(b"openalexkey", b""))

s, h, b = call("GET", "/api/assistant"); check("assistant GET -> 405", s == 405, s)
s, h, b = call("POST", "/api/assistant", raw=b"question=hi", headers={"Content-Type": "text/plain"}); check("assistant non-JSON content-type rejected (400)", s == 400, s)
s, h, b = call("POST", "/api/assistant", raw=b"{not json", headers=J); check("assistant malformed JSON -> 400", s == 400, s)
s, h, b = call("POST", "/api/assistant", body={"question": "hi"}, headers=J); check("assistant missing evidence -> 400", s == 400, s)
s, h, b = call("POST", "/api/assistant", body={"question": "What is known?", "evidence": [dict(ev, year=1)]}, headers=J); check("assistant invalid year -> 400", s == 400, s)
s, h, b = call("POST", "/api/assistant", raw=b'{"question":"' + b"x" * 30000 + b'"}', headers=J); check("assistant oversize -> 413", s == 413, s)
s, h, b = call("POST", "/api/assistant", body={"question": "What is known about graphene thermal conductivity?", "evidence": [ev]}, headers=J)
d = json.loads(b) if s == 200 else {}
check("assistant valid -> 200 retrieval fallback when no model bound", s == 200 and d.get("mode") == "retrieval" and d.get("citations") and d.get("notice"), f"{s} {b[:200]}")
check("assistant does not echo HTML", b"<script" not in b)
resps = [call("POST", "/api/assistant", body={"question": "What is known about graphene?", "evidence": [ev]}, headers=J) for _ in range(14)]
codes = [r[0] for r in resps]
check("assistant rate limit engages (429 within 14 rapid calls)", 429 in codes, codes)
r429 = next((r for r in resps if r[0] == 429), None)
check("rate-limited response has Retry-After and a JSON error", r429 is not None and "retry-after" in r429[1] and r429[2].startswith(b"{"), r429 and r429[1])

s, h, b = call("GET", "/api/live/doi?doi=nonsense"); check("live doi invalid -> 400", s == 400, s)
s, h, b = call("GET", "/api/live/doi"); check("live doi missing -> 400", s == 400, s)
s, h, b = call("GET", "/api/live/search?q=a"); check("live search too short -> 400", s == 400, s)
s, h, b = call("GET", "/api/live/search?q=" + "x" * 500); check("live search too long -> 400", s == 400, s)
s, h, b = call("POST", "/api/live/search?q=graphene"); check("live search POST -> 405", s == 405, s)
s, h, b = call("GET", "/api/live/search?q=graphene"); check("live search valid returns JSON (200 or a structured upstream error)", s in (200, 502, 503, 504, 429) and b.startswith(b"{"), f"{s} {b[:120]}")
s, h, b = call("GET", "/api/live/doi?doi=10.1038/nature14539"); check("live doi valid returns JSON (200 or structured error)", s in (200, 404, 502, 503, 504, 429) and b.startswith(b"{"), f"{s} {b[:120]}")

s, h, b = call("GET", "/"); check("home 200 html", s == 200 and b"<div id=\"root\"" in b)
csp = h.get("content-security-policy", ""); check("CSP present, no unsafe-eval, no external script", "script-src 'self'" in csp and "unsafe-eval" not in csp and "default-src 'self'" in csp, csp)
check("security headers on pages", h.get("x-frame-options") == "DENY" and h.get("x-content-type-options") == "nosniff" and "strict-transport-security" in h, str(h))
s, h, b = call("GET", "/paper/12"); check("SPA fallback for deep link", s == 200 and b"<div id=\"root\"" in b, s)
s, h, b = call("GET", "/data/manifest.json"); check("manifest served", s == 200 and json.loads(b)["counts"]["works"] > 1000)
s, h, b = call("GET", "/favicon.svg"); check("favicon served", s == 200)

print(f"\n{n - len(fails)}/{n} checks passed"); sys.exit(1 if fails else 0)

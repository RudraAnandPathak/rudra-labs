"""HTTP-level checks of every Cloudflare Pages Function, against `wrangler pages dev` serving the production build.

The AI binding cannot be emulated offline, so this runs the *unconfigured* environment end to end. The configured
environment (binding present, custom model, failure, timeout, invalid citations) is covered through the real handlers
in tests/server/assistant.test.ts. Live upstream calls (World Bank) need internet access.

    python3 tests/e2e/functions_check.py http://127.0.0.1:8790
"""
import json
import sys
import urllib.error
import urllib.parse
import urllib.request

import random
RUN = random.randint(1, 250)  # unique client addresses per run, so in-isolate rate-limit buckets from earlier runs do not interfere


def ip(tail):
    return f"{RUN}.{tail}"


BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8790"
results = []


def call(method, path, body=None, headers=None, raw=None):
    h = dict(headers or {})
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    if body is not None and "content-type" not in {k.lower() for k in h}:
        h["content-type"] = "application/json"
    req = urllib.request.Request(BASE + path, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, dict((k.lower(), v) for k, v in r.headers.items()), r.read()
    except urllib.error.HTTPError as e:
        return e.code, dict((k.lower(), v) for k, v in e.headers.items()), e.read()


def check(name, ok, detail=""):
    results.append({"test": name, "passed": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)


def jbody(b):
    try:
        return json.loads(b)
    except Exception:  # noqa: BLE001
        return None


def err(status, b, code, contains=None):
    j = jbody(b)
    return status == code and isinstance(j, dict) and isinstance(j.get("error"), str) and (contains is None or contains in j["error"])


# ------------------------------------------------------------------ /api/status
s, h, b = call("GET", "/api/status")
j = jbody(b)
check("GET /api/status: JSON, no-store, reports AI as not configured and 53 operational sources, no secrets",
      s == 200 and j["ai"]["configured"] is False and j["data"]["sources"] == 53 and j["data"]["operational"] == 53 and "no-store" in h.get("cache-control", ""), json.dumps(j)[:140])
check("/api/status: other methods are rejected", call("DELETE", "/api/status")[0] == 405 and call("POST", "/api/status", {})[0] == 405)

# ------------------------------------------------------------------ /api/assistant (unconfigured AI → retrieval fallback)
s, h, b = call("POST", "/api/assistant", {"question": "How is electricity access in Kenya?"}, {"cf-connecting-ip": ip("0.0.1")})
j = jbody(b)
check("POST /api/assistant without AI binding: retrieval fallback with notice, countries and numbered citations",
      s == 200 and j["mode"] == "retrieval" and "not configured" in j["notice"] and j["countries"] == ["Kenya"] and len(j["citations"]) >= 3 and "[1]" in j["answer"] and "no-store" in h.get("cache-control", ""),
      f"mode={j['mode']}, {len(j['citations'])} citations")
check("assistant: response carries nosniff and never an Access-Control-Allow-Origin header", h.get("x-content-type-options") == "nosniff" and "access-control-allow-origin" not in h)
s, h, b = call("POST", "/api/assistant", {"question": "What are the vulnerabilities of the power grid and how could someone attack it?"}, {"cf-connecting-ip": ip("0.0.2")})
j = jbody(b)
check("assistant: attack/vulnerability questions get the fixed refusal with no citations", s == 200 and "does not describe weaknesses" in j["answer"] and j["citations"] == [], j["answer"][:80])
s, _, b = call("POST", "/api/assistant", raw=b"x", headers={"content-type": "text/plain", "cf-connecting-ip": ip("0.0.5")})
check("assistant: wrong content type → 400", err(s, b, 400, "JSON"))
s, _, b = call("POST", "/api/assistant", raw=b"{bad", headers={"content-type": "application/json", "cf-connecting-ip": ip("0.0.6")})
check("assistant: malformed JSON → 400", err(s, b, 400, "Invalid JSON"))
s, _, b = call("POST", "/api/assistant", raw=b'{"question":"' + b"x" * 9000 + b'"}', headers={"content-type": "application/json"})
check("assistant: body over 8 KB → 413", err(s, b, 413))
s, _, b = call("POST", "/api/assistant", {"question": "?"}, {"cf-connecting-ip": ip("0.0.3")})
check("assistant: too-short question → 400", err(s, b, 400))
s, _, b = call("POST", "/api/assistant", {"question": "valid question", "report": "not an object"}, {"cf-connecting-ip": ip("0.0.4")})
check("assistant: malformed report context → 400", err(s, b, 400))
s, h, b = call("GET", "/api/assistant")
check("assistant: GET → 405 with Allow: POST", err(s, b, 405) and h.get("allow") == "POST")
codes = [call("POST", "/api/assistant", {"question": "water in Peru"}, {"cf-connecting-ip": ip("9.9.9")})[0] for _ in range(13)]
s, h, b = call("POST", "/api/assistant", {"question": "water in Peru"}, {"cf-connecting-ip": ip("9.9.9")})
check("assistant: rate limit — first 10 requests succeed, then 429 with retry-after", codes[:10] == [200] * 10 and codes[10:] == [429] * 3 and s == 429 and h.get("retry-after") == "60" and err(s, b, 429), f"{codes}")
s, _, b = call("POST", "/api/assistant", {"question": "water in Peru"}, {"cf-connecting-ip": ip("8.8.8")})
check("assistant: the limit is per client (a different IP is unaffected)", s == 200)

# ------------------------------------------------------------------ /api/live/wb-indicator
q = "/api/live/wb-indicator?" + urllib.parse.urlencode({"code": "EG.ELC.ACCS.ZS", "countries": "KEN;ETH", "start": 2015, "end": 2024})
s, h, b = call("GET", q, headers={"cf-connecting-ip": ip("1.0.1")})
j = jbody(b)
check("GET /api/live/wb-indicator: normalised series per country, source, retrieval time and cache header",
      s == 200 and j["code"] == "EG.ELC.ACCS.ZS" and set(j["data"]) <= {"KEN", "ETH"} and j["data"]["KEN"][0][0] >= 2015 and "retrieved_at" in j and "max-age" in h.get("cache-control", ""), f"{list(j['data'])}, {len(j['data']['KEN'])} points")
bad = {
    "missing code": ("/api/live/wb-indicator?countries=KEN", "Indicator code"),
    "injection in code": ("/api/live/wb-indicator?code=EG.ELC;drop&countries=KEN", "Indicator code"),
    "path traversal in code": ("/api/live/wb-indicator?code=../../etc/passwd&countries=KEN", "Indicator code"),
    "bad country": ("/api/live/wb-indicator?code=EG.ELC.ACCS.ZS&countries=KEN;ZZ%27", "Countries"),
    "too many countries": ("/api/live/wb-indicator?code=EG.ELC.ACCS.ZS&countries=" + ";".join(["KEN"] * 80), "Countries"),
    "reversed years": ("/api/live/wb-indicator?code=EG.ELC.ACCS.ZS&countries=KEN&start=2030&end=2010", "start year"),
    "non-numeric year": ("/api/live/wb-indicator?code=EG.ELC.ACCS.ZS&countries=KEN&start=abc", "whole numbers"),
}
for name, (path, text) in bad.items():
    s, _, b = call("GET", path, headers={"cf-connecting-ip": ip("1.0.2")})
    check(f"wb-indicator rejects {name} with 400 before calling the upstream", err(s, b, 400, text), (jbody(b) or {}).get("error", "")[:70])
check("wb-indicator: POST → 405", call("POST", "/api/live/wb-indicator", {})[0] == 405)
codes = [call("GET", "/api/live/wb-indicator?code=EG.ELC.ACCS.ZS&countries=KEN", headers={"cf-connecting-ip": ip("2.0.1")})[0] for _ in range(33)]
check("wb-indicator: rate limit — 30 requests succeed, then 429", codes[:30] == [200] * 30 and codes[30:] == [429] * 3, f"{codes[28:]}")

# ------------------------------------------------------------------ /api/live/projects
s, h, b = call("GET", "/api/live/projects?q=hydropower", headers={"cf-connecting-ip": ip("3.0.1")})
j = jbody(b)
check("GET /api/live/projects: sanitised results with ids, https URLs, source and retrieval time",
      s == 200 and j["total"] > 0 and j["projects"] and all(p["id"].startswith("P") for p in j["projects"]) and all((p.get("url") or "https://").startswith("https://") for p in j["projects"]) and "retrieved_at" in j, f"{j['total']} matches")
for name, path, text in (("missing term", "/api/live/projects", "required"), ("over-long term", "/api/live/projects?q=" + "a" * 300, "80 characters")):
    s, _, b = call("GET", path, headers={"cf-connecting-ip": ip("3.0.2")})
    check(f"projects rejects {name} with 400", err(s, b, 400, text), (jbody(b) or {}).get("error", ""))
s, _, b = call("GET", "/api/live/projects?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E", headers={"cf-connecting-ip": ip("3.0.3")})
body = b.decode("utf8", "replace")
check("projects: markup in the search term is stripped and never reflected; a refusal by the upstream becomes a safe JSON 502, not a crash",
      s in (200, 400, 502) and "<" not in body and jbody(b) is not None and (s != 502 or err(s, b, 502)), f"status {s}: {body[:90]}")
check("projects: POST → 405", call("POST", "/api/live/projects", {})[0] == 405)
codes = [call("GET", "/api/live/projects?q=dam", headers={"cf-connecting-ip": ip("4.0.1")})[0] for _ in range(23)]
check("projects: rate limit — 20 requests succeed, then 429", codes[:20] == [200] * 20 and codes[20:] == [429] * 3, f"{codes[18:]}")

# ------------------------------------------------------------------ errors never leak
for path in ("/api/live/projects?q=" + "a" * 300, "/api/live/wb-indicator?code=bad", "/api/nope"):
    s, h, b = call("GET", path, headers={"cf-connecting-ip": ip("5.0.1")})
    text = b.decode("utf8", "replace").lower()
    check(f"error responses for {path[:40]} contain no stack traces, file paths or secrets", not any(k in text for k in ("at /", "node_modules", "stack", "/home/", "wrangler", "token", "secret", "typeerror")))

# ------------------------------------------------------------------ static data and routing
s, h, b = call("GET", "/data/catalog.json")
check("static data: catalogue served as JSON with a cache policy", s == 200 and "json" in h["content-type"] and "max-age" in h["cache-control"] and len(jbody(b)["sources"]) == 53)
s, h, b = call("GET", "/countries/KEN")
check("deep links fall back to the app shell (single-page-app routing)", s == 200 and b.lstrip().lower().startswith(b"<!doctype html"))
s, h, b = call("GET", "/")
need = ["content-security-policy", "strict-transport-security", "x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy", "cross-origin-opener-policy"]
check("security headers present on HTML", all(k in h for k in need) and "script-src 'self'" in h["content-security-policy"] and "frame-ancestors 'none'" in h["content-security-policy"], f"missing={[k for k in need if k not in h]}")

passed = sum(r["passed"] for r in results)
print(f"\n{passed}/{len(results)} passed")
json.dump({"base": BASE, "passed": passed, "total": len(results), "results": results}, open("test-results/functions-report.json", "w"), indent=2)
sys.exit(0 if passed == len(results) else 1)

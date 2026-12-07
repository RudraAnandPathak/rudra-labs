"""Stage 1: fetch global aggregates, choose topics, fetch works. Everything is cached under pipeline/.cache."""
import json, time
from pathlib import Path
from neuroscope_pipeline import http, openalex
RAW = Path(__file__).parent / "raw"; RAW.mkdir(exist_ok=True)
t0 = time.time()
g = openalex.fetch_global()
(RAW / "global.json").write_text(json.dumps(g))
topics = openalex.choose_topics(g)
(RAW / "topics.json").write_text(json.dumps(topics, indent=1))
print(len(topics), "topics chosen", flush=True)
works = []
for i, t in enumerate(topics):
    works += openalex.fetch_topic_works(t)
    if i % 10 == 0: print(f"works {i}/{len(topics)} total={len(works)} budget={http.BUDGET} stats={http.STATS}", flush=True)
(RAW / "works_openalex.json").write_text(json.dumps({"retrieved": http.today(), "works": works}))
print("done", len(works), "raw works", time.time() - t0, http.STATS, http.BUDGET, flush=True)

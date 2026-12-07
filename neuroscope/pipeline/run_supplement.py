import json
from pathlib import Path
from neuroscope_pipeline import http, arxiv, europepmc
RAW = Path(__file__).parent / "raw"; RAW.mkdir(exist_ok=True)
ax = arxiv.fetch(); ep = europepmc.fetch()
(RAW / "arxiv.json").write_text(json.dumps({"retrieved": http.today(), "records": ax}))
(RAW / "europepmc.json").write_text(json.dumps({"retrieved": http.today(), "records": ep}))
print("supplement done", len(ax), len(ep), http.STATS, flush=True)

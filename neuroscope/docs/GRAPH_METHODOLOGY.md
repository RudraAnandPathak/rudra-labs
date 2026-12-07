# Knowledge graph and citation methodology

## Nodes

| Kind | Source | Notes |
|---|---|---|
| Paper | index | size on a log scale of provider citation count (8–38 px) |
| Author | author shards | shown only if shared by ≥ 2 papers on screen (≥ 3 when more than 60 papers) |
| Institution | institution shards | same rule; the source lists contain duplicates, which are removed |
| Topic | OpenAlex topic of each paper | same rule |

## Edges

| Edge | Meaning | Drawn |
|---|---|---|
| cites | citing → cited, from OpenAlex reference lists, kept only when both works are in the index | solid violet arrow |
| similar | LSA cosine ≥ 0.55, top 3 per node, both ends on screen | dashed cyan, **not a citation** |
| authored / affiliated / topic | attribute membership | thin grey |

41,191 in-index citation edges; 8,952 references point to works outside the index and are counted but not drawn. 69 edges (0.17%) run backwards in time by more than a year (cause not investigated); they are kept and disclosed, not removed.

## Influence

PageRank (damping 0.85, 60 iterations, dangling mass spread uniformly) over the in-index citation graph, stored scaled by N (mean 1). It measures position in this sample's citations. It is not a measure of quality, truth or importance in the field.

## Interaction limits

Default start: the 90 highest-PageRank papers (or one discipline's), a search's top 30 results, or a paper's neighbourhood. Node limit default 250, adjustable to 1,500 (`?cap=`). Above 600 nodes the layout uses fcose's draft quality. Exports: PNG, JSON, CSV (nodes and edges).

## Citation Explorer

Cited-by and references **within the index only**, with the provider's global count shown separately and labelled. “Second-order reach” counts papers that cite the citing papers (sample-based). Lineage follows reference chains back up to a depth limit. Timelines compare several papers' in-index citations by year.

## Performance

Measured with Chrome headless (software rendering): a 221-node, 1,342-edge real neighbourhood with all layers on renders in about 9 s end to end including data load; a synthetic 1,500-node, 4,500-edge stress graph lays out in about 1.8 s and runs at about 25 fps during wheel zoom. Real GPU-backed browsers should be faster; this was not measured.

## Tests

`tests/app/graph_report.test.ts`: citation symmetry between `refs` and `cites` shards (150 sampled edges), edge total equals the manifest, expansion respects its cap, PageRank normalisation, node cap and truncation flag, edge endpoints exist, in-set-only citations, attribute-node threshold, CSV row counts. `tests/e2e/graph_stress.py` for the 1,500-node case.

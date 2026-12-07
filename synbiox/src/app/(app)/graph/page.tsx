"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Core, EdgeSingular, ElementDefinition, NodeSingular } from "cytoscape";
import { Download, Expand, Maximize2, Route, Search, Trash2 } from "lucide-react";
import { Button, Chip, cx, ErrorState, formatDateTime, LoadingBlock, PageHeader } from "@/components/ui";
import { ApiClientError, apiGet } from "@/lib/api";
import { useDebounced } from "@/lib/hooks";
import type { Expansion, GEdge, GNode, NodeType } from "@/lib/types";
import { ws } from "@/lib/workspace";
import { LAST_GRAPH_KEY, NODE_STYLE } from "@/lib/graph";

const EDGE_LABEL: Record<string, string> = {
  associated_with: "Association",
  encodes: "Encodes",
  targets: "Drug target",
  indicated_for: "Indication",
  studies: "Trial studies",
  tests: "Trial tests",
  involved_in: "Process annotation",
  participates_in: "Pathway membership",
  mentions: "Literature mention",
};

function detailHref(n: GNode): string | null {
  switch (n.type) {
    case "disease":
      return n.ref.startsWith("name:") ? `/diseases/` : `/diseases/?id=${n.ref}`;
    case "gene":
      return `/genes/?symbol=${encodeURIComponent(n.label)}`;
    case "protein":
      return `/genes/?tab=protein&protein=${n.ref}`;
    case "drug":
      return `/drugs/?chembl=${n.ref}&name=${encodeURIComponent(n.label.toLowerCase())}`;
    case "trial":
      return `/trials/?id=${n.ref}`;
    case "publication":
      return `/research/paper/?id=${encodeURIComponent(n.ref)}`;
    case "pathway":
      return `/visual-lab/?pathway=${n.ref.split("|")[0]}`;
    default:
      return null;
  }
}


function GraphExplorer() {
  const sp = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const [nodes, setNodes] = useState<Map<string, GNode>>(new Map());
  const [edges, setEdges] = useState<Map<string, GEdge>>(new Map());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<{ kind: "node"; id: string } | { kind: "edge"; id: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<ApiClientError | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [query, setQuery] = useState(sp.get("q") ?? "");
  const [hits, setHits] = useState<GNode[] | null>(null);
  const [hideTypes, setHideTypes] = useState<Set<NodeType>>(new Set());
  const [hideEdges, setHideEdges] = useState<Set<string>>(new Set());
  const [pathFrom, setPathFrom] = useState("");
  const [pathTo, setPathTo] = useState("");
  const [pathResult, setPathResult] = useState<string | null>(null);
  const [filterText, setFilterText] = useState("");
  const [ready, setReady] = useState(false);
  const debouncedQ = useDebounced(query, 400);
  const [lastRetrieved, setLastRetrieved] = useState("");

  // ---- init cytoscape
  useEffect(() => {
    let destroyed = false;
    (async () => {
      const cytoscape = (await import("cytoscape")).default;
      if (destroyed || !containerRef.current) return;
      const cy = cytoscape({
        container: containerRef.current,
        minZoom: 0.15,
        maxZoom: 3,
        style: [
          {
            selector: "node",
            style: {
              "background-color": "data(color)",
              shape: "data(shape)" as never,
              width: "data(size)",
              height: "data(size)",
              label: "data(label)",
              color: "#dfe6f3",
              "font-size": 10,
              "font-family": "Geist, system-ui, sans-serif",
              "text-valign": "bottom",
              "text-margin-y": 5,
              "text-wrap": "ellipsis",
              "text-max-width": "120px",
              "text-outline-color": "#080D1B",
              "text-outline-width": 2.5,
              "border-width": 2,
              "border-color": "#080D1B",
              "overlay-opacity": 0,
            },
          },
          { selector: "node[?expanded]", style: { "border-color": "#F4F7FC", "border-width": 2.5 } },
          { selector: "node:selected", style: { "border-color": "#00D5FF", "border-width": 4 } },
          {
            selector: "edge",
            style: {
              width: "data(width)",
              "line-color": "#33466e",
              "curve-style": "bezier",
              "target-arrow-shape": "triangle",
              "target-arrow-color": "#33466e",
              "arrow-scale": 0.7,
              opacity: 0.85,
            },
          },
          { selector: "edge:selected", style: { "line-color": "#00D5FF", "target-arrow-color": "#00D5FF", width: 3 } },
          { selector: ".faded", style: { opacity: 0.12 } },
          { selector: ".path", style: { "line-color": "#00D5FF", "target-arrow-color": "#00D5FF", "border-color": "#00D5FF", "border-width": 4, width: 3.5, opacity: 1 } },
          { selector: ".hidden", style: { display: "none" } },
          { selector: ".match", style: { "border-color": "#ffb547", "border-width": 4 } },
        ],
      });
      cy.on("tap", "node", (e) => setSelected({ kind: "node", id: (e.target as NodeSingular).id() }));
      cy.on("tap", "edge", (e) => setSelected({ kind: "edge", id: (e.target as EdgeSingular).id() }));
      cy.on("tap", (e) => {
        if (e.target === cy) setSelected(null);
      });
      cyRef.current = cy;
      setReady(true);
    })();
    return () => {
      destroyed = true;
      cyRef.current?.destroy();
      cyRef.current = null;
    };
  }, []);

  const runLayout = useCallback((fit = true) => {
    const cy = cyRef.current;
    if (!cy) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cy.layout({ name: "cose", animate: !reduced && cy.nodes().length < 120, animationDuration: 600, fit, padding: 40, nodeRepulsion: () => 22000, idealEdgeLength: () => 130, nodeOverlap: 20, nodeDimensionsIncludeLabels: true, gravity: 0.6, randomize: false } as never).run();
  }, []);

  const addExpansion = useCallback(
    (x: Expansion) => {
      const cy = cyRef.current;
      if (!cy) return;
      const els: ElementDefinition[] = [];
      const allNodes = [x.center, ...x.nodes];
      const center = cy.getElementById(x.center.id);
      const cpos = center.nonempty() ? center.position() : { x: 0, y: 0 };
      allNodes.forEach((n, i) => {
        if (cy.getElementById(n.id).nonempty()) return;
        const st = NODE_STYLE[n.type];
        const angle = (i / Math.max(1, allNodes.length)) * Math.PI * 2;
        els.push({
          group: "nodes",
          data: { id: n.id, label: n.label, color: st.color, shape: st.shape, size: n.id === x.center.id ? 34 : n.type === "publication" ? 16 : 22, type: n.type },
          position: { x: cpos.x + Math.cos(angle) * 140, y: cpos.y + Math.sin(angle) * 140 },
        });
      });
      for (const e of x.edges) {
        if (cy.getElementById(e.id).nonempty()) continue;
        els.push({ group: "edges", data: { id: e.id, source: e.source, target: e.target, type: e.type, width: e.score ? 1 + e.score * 3 : 1.3 } });
      }
      cy.add(els);
      cy.getElementById(x.center.id).data("expanded", true);
      setNodes((m) => {
        const n = new Map(m);
        allNodes.forEach((g) => n.set(g.id, n.get(g.id) ?? g));
        return n;
      });
      setEdges((m) => {
        const n = new Map(m);
        x.edges.forEach((e) => n.set(e.id, e));
        return n;
      });
      setExpanded((s) => new Set(s).add(x.center.id));
      setNotes(x.notes);
      setLastRetrieved(x.retrievedAt);
      runLayout(true);
    },
    [runLayout],
  );

  const expand = useCallback(
    async (n: Pick<GNode, "id" | "type" | "ref" | "label">) => {
      if (n.type === "publication") return;
      setBusy(n.label);
      setErr(null);
      try {
        const x = await apiGet<Expansion>("graph/expand", { type: n.type, ref: n.ref });
        addExpansion(x);
        setSelected({ kind: "node", id: x.center.id });
        cyRef.current?.getElementById(x.center.id).select();
      } catch (e) {
        setErr(e as ApiClientError);
      } finally {
        setBusy(null);
      }
    },
    [addExpansion],
  );

  // seed from URL
  const seeded = useRef(false);
  useEffect(() => {
    if (!ready || seeded.current) return;
    const type = sp.get("type") as NodeType | null;
    const ref = sp.get("ref");
    if (type && ref) {
      seeded.current = true;
      void expand({ id: `${type}:${ref}`, type, ref, label: ref });
    }
  }, [ready, sp, expand]);

  // search suggestions
  useEffect(() => {
    if (debouncedQ.trim().length < 2) {
      setHits(null);
      return;
    }
    const ctrl = new AbortController();
    apiGet<{ results: GNode[] }>("graph/search", { q: debouncedQ.trim() }, ctrl.signal)
      .then((r) => setHits(r.results))
      .catch(() => setHits([]));
    return () => ctrl.abort();
  }, [debouncedQ]);

  // visibility filters
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => {
      cy.nodes().forEach((n) => {
        n.toggleClass("hidden", hideTypes.has(n.data("type")));
      });
      cy.edges().forEach((e) => {
        e.toggleClass("hidden", hideEdges.has(e.data("type")) || e.source().hasClass("hidden") || e.target().hasClass("hidden"));
      });
    });
  }, [hideTypes, hideEdges, nodes, edges]);

  // text highlight
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const t = filterText.trim().toLowerCase();
    cy.nodes().forEach((n) => {
      n.toggleClass("match", !!t && String(n.data("label")).toLowerCase().includes(t));
    });
  }, [filterText, nodes]);

  // persist last graph for reports
  useEffect(() => {
    if (!edges.size) return;
    try {
      window.localStorage.setItem(LAST_GRAPH_KEY, JSON.stringify({ savedAt: new Date().toISOString(), nodes: [...nodes.values()], edges: [...edges.values()] }));
    } catch {
      /* storage full: non-critical */
    }
    const center = [...expanded][0];
    const cn = center ? nodes.get(center) : undefined;
    if (cn) ws.visit({ type: "graph", id: cn.id, label: `Graph: ${cn.label}`, href: `/graph/?type=${cn.type}&ref=${encodeURIComponent(cn.ref)}` });
  }, [edges, nodes, expanded]);

  const selNode = selected?.kind === "node" ? nodes.get(selected.id) : undefined;
  const selEdge = selected?.kind === "edge" ? edges.get(selected.id) : undefined;
  const neighbours = useMemo(() => {
    if (!selNode) return [];
    return [...edges.values()]
      .filter((e) => e.source === selNode.id || e.target === selNode.id)
      .map((e) => ({ e, other: nodes.get(e.source === selNode.id ? e.target : e.source)! }))
      .filter((x) => x.other);
  }, [selNode, edges, nodes]);

  function focusNode(id: string) {
    const cy = cyRef.current;
    if (!cy) return;
    cy.elements().unselect();
    const n = cy.getElementById(id);
    n.select();
    cy.animate({ center: { eles: n }, zoom: Math.max(cy.zoom(), 1) }, { duration: 350 });
    setSelected({ kind: "node", id });
  }

  function findPath() {
    const cy = cyRef.current;
    if (!cy) return;
    cy.elements().removeClass("path faded");
    const a = cy.getElementById(pathFrom);
    const b = cy.getElementById(pathTo);
    if (a.empty() || b.empty()) return;
    const res = cy.elements(":visible").aStar({ root: a, goal: b, directed: false });
    if (!res.found) {
      setPathResult("No connection between these entities in the current graph. Expand more nodes and try again.");
      return;
    }
    cy.elements().addClass("faded");
    res.path.removeClass("faded").addClass("path");
    const names = res.path.nodes().map((n) => n.data("label"));
    setPathResult(`${names.join("  ›  ")} (${res.path.edges().length} relationship${res.path.edges().length === 1 ? "" : "s"}). Click each edge to see its evidence.`);
    cy.fit(res.path, 60);
  }

  function clearGraph() {
    cyRef.current?.elements().remove();
    setNodes(new Map());
    setEdges(new Map());
    setExpanded(new Set());
    setSelected(null);
    setNotes([]);
    setPathResult(null);
  }

  function exportPng() {
    const cy = cyRef.current;
    if (!cy) return;
    const uri = cy.png({ full: true, scale: 2, bg: "#080D1B" });
    const a = document.createElement("a");
    a.href = uri;
    a.download = "synbiox-knowledge-graph.png";
    a.click();
  }
  function exportJson() {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), retrievedAt: lastRetrieved, nodes: [...nodes.values()], edges: [...edges.values()] }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "synbiox-knowledge-graph.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const typesPresent = useMemo(() => [...new Set([...nodes.values()].map((n) => n.type))], [nodes]);
  const edgeTypesPresent = useMemo(() => [...new Set([...edges.values()].map((e) => e.type))], [edges]);
  const sortedNodes = useMemo(() => [...nodes.values()].filter((n) => n.type !== "publication").sort((a, b) => a.label.localeCompare(b.label)), [nodes]);

  return (
    <>
      <PageHeader
        title="Biomedical knowledge graph"
        description="Start from a disease, gene, protein, drug or trial and expand outwards. Every connection comes from a retrieved record and opens its evidence and source when you select it. Nothing is inferred."
      />
      <div className="relative mb-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search an entity to add, e.g. Alzheimer disease, APOE, imatinib, P04637, NCT04368728"
              aria-label="Search for a biological entity"
              className="w-full h-12 rounded-xl bg-navy/70 border border-line pl-10 pr-3 text-[15px] focus:border-cyan/70 outline-none"
            />
          </div>
        </div>
        {hits && query.trim().length >= 2 && (
          <ul className="absolute z-30 mt-2 w-full max-h-80 overflow-y-auto scrollbar-thin rounded-xl border border-line bg-deep shadow-2xl p-1.5">
            {hits.length === 0 && <li className="px-3 py-2 text-sm text-muted">No matching diseases, genes, drugs, proteins or trials.</li>}
            {hits.map((h) => (
              <li key={h.id}>
                <button
                  className="w-full text-left rounded-lg px-3 py-2 hover:bg-white/5 flex items-center gap-3"
                  onClick={() => {
                    setHits(null);
                    setQuery("");
                    void expand(h);
                  }}
                >
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: NODE_STYLE[h.type].color }} aria-hidden />
                  <span className="min-w-0">
                    <span className="text-[14px] text-white">{h.label}</span>
                    <span className="text-xs text-muted ml-2">{NODE_STYLE[h.type].label}</span>
                    {h.sublabel && <span className="block text-xs text-muted truncate">{h.sublabel}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-4">
        <div className="relative rounded-2xl border border-line overflow-hidden bg-navy sci-grid h-[62vh] min-h-[460px]">
          <div ref={containerRef} className="h-full w-full" role="application" aria-label="Interactive knowledge graph. Use the panel on the right for a keyboard-accessible list of entities and relationships." />
          {nodes.size === 0 && !busy && (
            <div className="absolute inset-0 grid place-items-center pointer-events-none p-6">
              <div className="text-center max-w-md">
                <p className="text-white">Your graph is empty.</p>
                <p className="text-sm text-muted mt-1.5">
                  Search above, or start from{" "}
                  <span className="pointer-events-auto">
                    <button className="text-cyan hover:underline" onClick={() => expand({ id: "disease:MONDO_0004975", type: "disease", ref: "MONDO_0004975", label: "Alzheimer disease" })}>Alzheimer disease</button>,{" "}
                    <button className="text-cyan hover:underline" onClick={() => expand({ id: "gene:ENSG00000141510", type: "gene", ref: "ENSG00000141510", label: "TP53" })}>TP53</button> or{" "}
                    <button className="text-cyan hover:underline" onClick={() => expand({ id: "drug:CHEMBL941", type: "drug", ref: "CHEMBL941", label: "imatinib" })}>imatinib</button>
                  </span>
                  .
                </p>
              </div>
            </div>
          )}
          {busy && (
            <div className="absolute top-3 left-3 glass rounded-lg px-3 py-1.5 text-sm text-soft" role="status">
              Retrieving connections for {busy}…
            </div>
          )}
          <div className="absolute top-3 right-3 flex gap-1.5">
            <Button size="sm" onClick={() => cyRef.current?.fit(undefined, 40)} aria-label="Fit graph to view" title="Fit to view"><Maximize2 size={14} /></Button>
            <Button size="sm" onClick={() => runLayout(true)} title="Re-run layout">Layout</Button>
            <Button size="sm" onClick={exportPng} disabled={!nodes.size} title="Download PNG"><Download size={14} /> PNG</Button>
            <Button size="sm" onClick={exportJson} disabled={!nodes.size} title="Download JSON with evidence">JSON</Button>
            <Button size="sm" onClick={clearGraph} disabled={!nodes.size} aria-label="Clear graph"><Trash2 size={14} /></Button>
          </div>
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-x-3 gap-y-1 pointer-events-none">
            {(typesPresent.length ? typesPresent : (Object.keys(NODE_STYLE) as NodeType[])).map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5 text-[11.5px] text-soft/80">
                <span className="h-2 w-2 rounded-full" style={{ background: NODE_STYLE[t].color }} />
                {NODE_STYLE[t].label}
              </span>
            ))}
          </div>
        </div>

        <aside className="flex flex-col gap-4 min-w-0">
          {err && <ErrorState error={err} />}
          <div className="glass rounded-2xl p-4">
            {selNode ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ background: NODE_STYLE[selNode.type].color }} aria-hidden />
                  <span className="text-xs text-muted">{NODE_STYLE[selNode.type].label}</span>
                </div>
                <h2 className="text-lg text-white mt-1 leading-snug">{selNode.label}</h2>
                {selNode.sublabel && <p className="text-[13px] text-muted mt-0.5">{selNode.sublabel}</p>}
                <div className="flex flex-wrap gap-2 mt-3">
                  {selNode.expandable && (
                    <Button size="sm" variant="primary" onClick={() => expand(selNode)} disabled={!!busy}>
                      <Expand size={14} /> {expanded.has(selNode.id) ? "Refresh connections" : "Expand connections"}
                    </Button>
                  )}
                  {detailHref(selNode) && (
                    <a href={detailHref(selNode)!} className="inline-flex items-center h-8 px-3 rounded-lg border border-line text-[13px] hover:border-cyan/50">
                      Open details
                    </a>
                  )}
                  {selNode.url && (
                    <a href={selNode.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center h-8 px-3 rounded-lg text-[13px] text-muted hover:text-white">
                      Source record
                    </a>
                  )}
                </div>
                <h3 className="text-[13px] text-muted mt-4 mb-1.5">{neighbours.length} connections in this graph</h3>
                <ul className="max-h-72 overflow-y-auto scrollbar-thin -mx-1 pr-1">
                  {neighbours.map(({ e, other }) => (
                    <li key={e.id}>
                      <button onClick={() => focusNode(other.id)} className="w-full text-left rounded-lg px-2 py-1.5 hover:bg-white/5 flex items-start gap-2">
                        <span className="h-2 w-2 rounded-full mt-1.5 shrink-0" style={{ background: NODE_STYLE[other.type].color }} aria-hidden />
                        <span className="min-w-0">
                          <span className="text-[13.5px] text-soft block truncate">{other.label}</span>
                          <span className="text-[11.5px] text-muted">{e.label}{typeof e.score === "number" ? `, score ${e.score.toFixed(2)}` : ""}</span>
                        </span>
                      </button>
                      <button onClick={() => { setSelected({ kind: "edge", id: e.id }); cyRef.current?.elements().unselect(); cyRef.current?.getElementById(e.id).select(); }} className="ml-6 text-[11.5px] text-cyan/80 hover:underline">
                        View evidence
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : selEdge ? (
              <>
                <Chip tone="cyan">{EDGE_LABEL[selEdge.type] ?? selEdge.type}</Chip>
                <p className="text-white mt-2 text-[15px] leading-snug">
                  {nodes.get(selEdge.source)?.label} <span className="text-muted">{selEdge.label}</span> {nodes.get(selEdge.target)?.label}
                </p>
                <h3 className="text-[13px] text-muted mt-3 mb-1">Evidence</h3>
                <p className="text-[13.5px] text-soft/90 leading-relaxed">{selEdge.evidence}</p>
                <a href={selEdge.provenance.url} target="_blank" rel="noopener noreferrer" className="inline-block mt-3 text-sm text-cyan hover:underline">
                  Source: {selEdge.provenance.name}
                </a>
                <div className="flex gap-2 mt-3">
                  <Button size="sm" onClick={() => focusNode(selEdge.source)}>Go to {nodes.get(selEdge.source)?.label.slice(0, 18)}</Button>
                  <Button size="sm" onClick={() => focusNode(selEdge.target)}>Go to {nodes.get(selEdge.target)?.label.slice(0, 18)}</Button>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted">Select a node to see its connections, or a line to see the evidence behind a relationship. Expanded nodes have a white outline.</p>
            )}
          </div>

          {nodes.size > 0 && (
            <>
              <div className="glass rounded-2xl p-4">
                <h2 className="text-[15px] text-white mb-2">Filter</h2>
                <input value={filterText} onChange={(e) => setFilterText(e.target.value)} placeholder="Highlight nodes by name" aria-label="Highlight nodes by name" className="w-full h-9 rounded-lg bg-navy/70 border border-line px-3 text-sm mb-3" />
                <p className="text-xs text-muted mb-1.5">Entity types</p>
                <div className="flex flex-wrap gap-1.5">
                  {typesPresent.map((t) => (
                    <button key={t} onClick={() => setHideTypes((s) => { const n = new Set(s); if (n.has(t)) n.delete(t); else n.add(t); return n; })} aria-pressed={!hideTypes.has(t)} className={cx("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs", hideTypes.has(t) ? "border-line text-muted line-through" : "border-line text-soft")}>
                      <span className="h-2 w-2 rounded-full" style={{ background: NODE_STYLE[t].color }} />
                      {NODE_STYLE[t].label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted mt-3 mb-1.5">Connection types</p>
                <div className="flex flex-wrap gap-1.5">
                  {edgeTypesPresent.map((t) => (
                    <button key={t} onClick={() => setHideEdges((s) => { const n = new Set(s); if (n.has(t)) n.delete(t); else n.add(t); return n; })} aria-pressed={!hideEdges.has(t)} className={cx("rounded-full border px-2.5 py-0.5 text-xs", hideEdges.has(t) ? "border-line text-muted line-through" : "border-cyan/30 text-soft")}>
                      {EDGE_LABEL[t] ?? t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="glass rounded-2xl p-4">
                <h2 className="text-[15px] text-white mb-2">Find a relationship</h2>
                <div className="flex flex-col gap-2">
                  <select value={pathFrom} onChange={(e) => setPathFrom(e.target.value)} aria-label="From entity" className="h-9 rounded-lg bg-navy/70 border border-line px-2 text-sm">
                    <option value="">From…</option>
                    {sortedNodes.map((n) => <option key={n.id} value={n.id}>{n.label} ({NODE_STYLE[n.type].label})</option>)}
                  </select>
                  <select value={pathTo} onChange={(e) => setPathTo(e.target.value)} aria-label="To entity" className="h-9 rounded-lg bg-navy/70 border border-line px-2 text-sm">
                    <option value="">To…</option>
                    {sortedNodes.map((n) => <option key={n.id} value={n.id}>{n.label} ({NODE_STYLE[n.type].label})</option>)}
                  </select>
                  <div className="flex gap-2">
                    <Button size="sm" variant="primary" onClick={findPath} disabled={!pathFrom || !pathTo || pathFrom === pathTo}>
                      <Route size={14} /> Find connection
                    </Button>
                    {pathResult && <Button size="sm" variant="subtle" onClick={() => { cyRef.current?.elements().removeClass("path faded"); setPathResult(null); }}>Clear</Button>}
                  </div>
                  {pathResult && <p className="text-[13px] text-soft/85">{pathResult}</p>}
                </div>
              </div>
              <div className="text-xs text-muted space-y-1">
                <p>{nodes.size} entities, {edges.size} relationships{lastRetrieved ? `; last retrieved ${formatDateTime(lastRetrieved)}` : ""}.</p>
                {notes.map((n, i) => <p key={i}>{n}</p>)}
                <p>Sources: Open Targets Platform, ChEMBL, UniProt, Gene Ontology, Reactome, ClinicalTrials.gov and Europe PMC. Literature links reflect co-occurrence, not curated biology.</p>
              </div>
            </>
          )}
        </aside>
      </div>
    </>
  );
}

export default function GraphPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <GraphExplorer />
    </Suspense>
  );
}

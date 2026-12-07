import type { NodeType } from "./types";

export const NODE_STYLE: Record<NodeType, { color: string; shape: string; label: string }> = {
  disease: { color: "#ff7a90", shape: "round-rectangle", label: "Disease" },
  gene: { color: "#00d5ff", shape: "ellipse", label: "Gene" },
  protein: { color: "#5b8cff", shape: "hexagon", label: "Protein" },
  drug: { color: "#ffb547", shape: "diamond", label: "Drug" },
  trial: { color: "#3ddc97", shape: "barrel", label: "Clinical trial" },
  publication: { color: "#aab6cc", shape: "rectangle", label: "Publication" },
  process: { color: "#e879f9", shape: "round-triangle", label: "Biological process" },
  pathway: { color: "#a3e635", shape: "round-tag", label: "Pathway" },
};

export const LAST_GRAPH_KEY = "synbiox.graph.last";

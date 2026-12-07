/** One colour per discipline, chosen to stay distinguishable on the dark background. Order = manifest.disciplines order. */
export const DISC_COLORS = ["#7c9cff", "#c084fc", "#fbbf24", "#34d399", "#f472b6", "#22d3ee", "#a3e635", "#fb923c", "#60a5fa", "#e879f9", "#f87171", "#2dd4bf", "#facc15"];
export const SLUG_ORDER = ["physics", "astronomy", "mathematics", "chemistry", "biology", "computer-science", "ai", "earth-sciences", "materials", "engineering", "medicine", "environment", "economics"];
export function discColor(i: number): string { return DISC_COLORS[i % DISC_COLORS.length]; }
export const KIND_COLORS = { paper: "#8b5cf6", author: "#22d3ee", institution: "#fbbf24", topic: "#34d399", keyword: "#f472b6", external: "#5a6290" } as const;

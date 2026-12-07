"use client";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useI18n, useStore } from "../lib/client/store";
import { useWebGL, useReducedMotionPref } from "../lib/client/gfx";
import { areaToM2, M2_PER_HECTARE, fmt } from "../lib/units";
import { cropById } from "../lib/data/crops";
import { SERIES } from "./charts";
import { Empty, LinkButton } from "./ui";

const FarmScene = dynamic(() => import("./three/farm-scene"), { ssr: false, loading: () => null });
const CROP_COLOR: Record<string, string> = { wheat: "#d9b45a", rice: "#8fc272", maize: "#e2c744", sugarcane: "#4f9a5b", potato: "#b58a5c", mustard: "#e8d23c" };

/** Plots come only from what the farmer entered on the Farm profile page. */
export function FarmViz() {
  const { state } = useStore();
  const { t, tr } = useI18n();
  const gl = useWebGL();
  const reduced = useReducedMotionPref();
  const [sel, setSel] = useState<string | null>(null);
  const plots = useMemo(() => (state.farm?.plots ?? []).filter((p) => p.area.value > 0).map((p, i) => {
    let m2 = 0; try { m2 = areaToM2(p.area); } catch { /* skip unusable plot */ }
    return { id: p.id, name: p.name, hectares: m2 / M2_PER_HECTARE, color: (p.cropId && CROP_COLOR[p.cropId]) || SERIES[i % SERIES.length], cropId: p.cropId, area: p.area };
  }).filter((p) => p.hectares > 0), [state.farm]);
  if (!state.hydrated) return null;
  if (plots.length === 0) return <Empty title={tr("No plots to show yet", "अभी दिखाने के लिए कोई प्लॉट नहीं")} action={<LinkButton href="/app/farm/">{tr("Add plots on the Farm profile", "खेत प्रोफ़ाइल में प्लॉट जोड़ें")}</LinkButton>}>{tr("This view draws only the plots you enter. Nothing is made up.", "यह दृश्य केवल आपके दर्ज किए प्लॉट दिखाता है। कुछ भी अपनी ओर से नहीं जोड़ा जाता।")}</Empty>;
  const cur = plots.find((p) => p.id === sel) ?? null;
  return (
    <div className="grid gap-5 md:grid-cols-[1.4fr_1fr]">
      <div className="relative h-72 overflow-hidden rounded-xl border border-line bg-[#f1ede0] sm:h-96">
        {gl === "yes" ? <FarmScene plots={plots} selected={sel} onSelect={setSel} auto={!reduced} /> : <p className="grid h-full place-items-center px-6 text-center text-sm text-muted">{gl === "pending" ? "…" : tr("3D view is not available on this device. Use the list.", "इस डिवाइस पर 3D दृश्य उपलब्ध नहीं है। सूची देखें।")}</p>}
      </div>
      <div>
        <ul className="space-y-2" aria-label={tr("Plots", "प्लॉट")}>
          {plots.map((p) => (
            <li key={p.id}>
              <button type="button" aria-pressed={p.id === sel} onClick={() => setSel(p.id === sel ? null : p.id)} className={`flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm ${p.id === sel ? "border-forest bg-leaf-wash" : "border-line bg-surface hover:bg-leaf-wash"}`}>
                <span aria-hidden className="size-4 shrink-0 rounded" style={{ background: p.color }} />
                <span className="font-bold text-forest">{p.name}</span>
                <span className="num ml-auto text-muted">{fmt(p.hectares, 2)} ha</span>
              </button>
            </li>
          ))}
        </ul>
        {cur && (
          <div className="mt-3 rounded-lg bg-leaf-wash p-3 text-sm" role="status">
            <p className="font-bold text-forest">{cur.name}</p>
            <p>{fmt(cur.area.value, 2)} {cur.area.unit.replace("_", " ")} ≈ {fmt(cur.hectares, 3)} ha</p>
            <p>{cur.cropId && cropById(cur.cropId) ? t(cropById(cur.cropId)!.name) : tr("No crop set", "फसल तय नहीं")}</p>
          </div>
        )}
        <p className="mt-3 text-xs text-muted">{tr("Plot sizes are drawn to scale from the areas you entered. Colours show the crop you chose.", "प्लॉट के आकार आपके दर्ज क्षेत्रफल के अनुपात में हैं। रंग आपकी चुनी फसल दिखाते हैं।")}</p>
      </div>
    </div>
  );
}

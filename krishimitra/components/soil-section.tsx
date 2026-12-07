"use client";
import { useRef, useState } from "react";
import { useI18n, useStore } from "../lib/client/store";
import { b } from "../lib/i18n";

const LAYERS = [
  { id: "top", h: 54, c: "#6b4a2f", name: b("Topsoil", "ऊपरी मिट्टी"), text: b("The top 15 to 20 cm that is tilled. Seeds germinate here and most nutrient exchange happens here.", "ऊपर की 15 से 20 सेमी परत जिसकी जुताई होती है। बीज यहीं जमते हैं और अधिकतर पोषक तत्वों का लेन-देन यहीं होता है।") },
  { id: "om", h: 36, c: "#4a3320", name: b("Organic matter", "जैविक पदार्थ"), text: b("Decaying crop residue, manure and soil life. It holds water and nutrients. Soil tests report it as organic carbon (OC).", "सड़ते फसल अवशेष, खाद और मिट्टी के जीव। यह पानी और पोषक तत्व थामता है। मिट्टी जाँच में इसे जैविक कार्बन (OC) कहते हैं।") },
  { id: "root", h: 58, c: "#8b6748", name: b("Root zone", "जड़ क्षेत्र"), text: b("The depth where most roots take up water. Irrigation planning uses this depth for each crop.", "वह गहराई जहाँ अधिकतर जड़ें पानी लेती हैं। सिंचाई योजना हर फसल के लिए यही गहराई मानती है।") },
  { id: "sub", h: 46, c: "#b08a63", name: b("Subsoil", "अवमृदा"), text: b("Deeper, denser and lower in organic matter. Deep-rooted crops draw water from here; hardpans and salts can build up.", "गहरी, सघन और कम जैविक पदार्थ वाली परत। गहरी जड़ वाली फसलें यहाँ से पानी लेती हैं; कड़ी परत और लवण यहाँ जमा हो सकते हैं।") },
];

export function SoilSection() {
  const { t, tr } = useI18n();
  const { state } = useStore();
  const [rot, setRot] = useState(-24);
  const [sel, setSel] = useState("top");
  const start = useRef<{ x: number; r: number } | null>(null);
  const W = 220, D = 150;
  const total = LAYERS.reduce((s, l) => s + l.h, 0);
  const layer = LAYERS.find((l) => l.id === sel)!;
  const measuredOc = state.soil?.values.oc?.value ?? null;
  const measuredPh = state.soil?.values.ph?.value ?? null;
  return (
    <div className="grid items-center gap-8 md:grid-cols-2">
      <div className="scene3d select-none" style={{ touchAction: "pan-y" }}
        onPointerDown={(e) => { start.current = { x: e.clientX, r: rot }; }}
        onPointerMove={(e) => { if (start.current) setRot(start.current.r + (e.clientX - start.current.x) * 0.6); }}
        onPointerUp={() => { start.current = null; }} onPointerLeave={() => { start.current = null; }}>
        <div className="mx-auto" style={{ width: W, height: total + 40, position: "relative" }}>
          <div className="soilblock absolute left-0 top-6" style={{ width: W, height: total, transform: `rotateX(-14deg) rotateY(${rot}deg)` }} role="img" aria-label={tr("Illustrative soil cross-section: topsoil, organic matter, root zone, subsoil", "उदाहरण के लिए मिट्टी की काट: ऊपरी मिट्टी, जैविक पदार्थ, जड़ क्षेत्र, अवमृदा")}>
            {LAYERS.map((l, i) => { const top = LAYERS.slice(0, i).reduce((a, x) => a + x.h, 0); return (
              <div key={l.id}>
                <div className="absolute left-0 w-full" style={{ top, height: l.h, background: l.c, transform: `translateZ(${D / 2}px)`, outline: sel === l.id ? "2px solid #bfe3a8" : "none", outlineOffset: -2 }} />
                <div className="absolute" style={{ top, height: l.h, width: D, left: W - D / 2, background: l.c, filter: "brightness(0.8)", transform: "rotateY(90deg)" }} />
                <div className="absolute left-0 w-full" style={{ top, height: l.h, background: l.c, filter: "brightness(0.65)", transform: `rotateY(180deg) translateZ(${D / 2}px)` }} />
                <div className="absolute" style={{ top, height: l.h, width: D, left: -D / 2, background: l.c, filter: "brightness(0.72)", transform: "rotateY(-90deg)" }} />
              </div>); })}
            <div className="absolute left-0" style={{ top: -D / 2, width: W, height: D, background: "linear-gradient(#83b96b,#6aa458)", transform: "rotateX(90deg)" }} />
          </div>
        </div>
        <p className="mt-2 text-center text-xs text-muted">{tr("Drag to turn the block.", "ब्लॉक घुमाने के लिए खींचें।")}</p>
      </div>
      <div>
        <div role="group" aria-label={tr("Soil layers", "मिट्टी की परतें")} className="flex flex-wrap gap-2">
          {LAYERS.map((l) => (
            <button key={l.id} type="button" aria-pressed={sel === l.id} onClick={() => setSel(l.id)} className={`min-h-11 rounded-lg border px-3 text-sm font-bold ${sel === l.id ? "border-forest bg-forest text-white" : "border-line bg-surface text-forest hover:bg-leaf-wash"}`}>{t(l.name)}</button>
          ))}
        </div>
        <h3 className="mt-4 text-lg font-extrabold text-forest">{t(layer.name)}</h3>
        <p className="mt-1 text-[15px] text-ink">{t(layer.text)}</p>
        <p className="mt-3 rounded-lg bg-earth-wash px-3 py-2 text-xs text-ink"><strong>{tr("Illustration only.", "केवल चित्र।")}</strong> {tr("Layer depths and colours here are typical, not measured on your field.", "यहाँ परतों की गहराई और रंग सामान्य हैं, आपके खेत में मापे हुए नहीं।")}</p>
        {(layer.id === "om" || layer.id === "top") && (measuredOc !== null || measuredPh !== null) && (
          <p className="mt-3 rounded-lg bg-leaf-wash px-3 py-2 text-sm text-ink"><strong>{tr("From your soil report (measured):", "आपकी मिट्टी रिपोर्ट से (मापा हुआ):")}</strong> {measuredPh !== null && `pH ${measuredPh}`}{measuredPh !== null && measuredOc !== null && ", "}{measuredOc !== null && `${tr("organic carbon", "जैविक कार्बन")} ${measuredOc}${state.soil?.values.oc?.unit ? ` ${state.soil.values.oc.unit}` : " %"}`}</p>
        )}
      </div>
    </div>
  );
}

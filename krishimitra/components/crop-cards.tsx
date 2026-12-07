"use client";
import Link from "next/link";
import { useRef } from "react";
import { cropById, SEASONS } from "../lib/data/crops";
import { useI18n } from "../lib/client/store";
import { CropGlyph } from "./crop-glyph";

export const SHOWCASE = ["wheat", "rice", "maize", "sugarcane", "potato", "mustard"];
const WASH: Record<string, string> = { wheat: "#f3e6c4", rice: "#e4efd5", maize: "#f6ecb7", sugarcane: "#d7ead3", potato: "#efe0cf", mustard: "#f4ebb0" };

function Card({ id }: { id: string }) {
  const { t, tr } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const crop = cropById(id)!;
  const move = (e: React.PointerEvent) => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `rotateY(${px * 18}deg) rotateX(${-py * 18}deg)`;
  };
  const reset = () => { if (ref.current) ref.current.style.transform = ""; };
  const seasons = crop.seasons.map((s) => t(SEASONS.find((x) => x.id === s)!.label).split(" (")[0]).join(", ");
  return (
    <div className="scene3d">
      <div ref={ref} className="card3d rounded-2xl border border-line p-5" style={{ background: WASH[id] ?? "#eef3e6", touchAction: "pan-y" }}
        onPointerMove={move} onPointerDown={move} onPointerLeave={reset} onPointerUp={reset} onPointerCancel={reset}>
        <div className="lift">
          <CropGlyph id={id} className="size-16 text-forest" />
          <h3 className="mt-3 text-xl font-extrabold text-forest">{t(crop.name)}</h3>
          <dl className="mt-2 space-y-0.5 text-sm text-ink">
            <div className="flex gap-1.5"><dt className="text-muted">{tr("Season:", "मौसम:")}</dt><dd>{seasons}</dd></div>
            <div className="flex gap-1.5"><dt className="text-muted">{tr("Duration:", "अवधि:")}</dt><dd className="num">{crop.durationDays[0]}–{crop.durationDays[1]} {tr("days", "दिन")}</dd></div>
            <div className="flex gap-1.5"><dt className="text-muted">{tr("Water need:", "पानी की ज़रूरत:")}</dt><dd>{crop.waterNeed === "high" ? tr("High", "अधिक") : crop.waterNeed === "medium" ? tr("Medium", "मध्यम") : tr("Low", "कम")}</dd></div>
          </dl>
          <Link href="/app/crops/" className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-green-deep underline underline-offset-4">{tr("Check for my field", "मेरे खेत के लिए देखें")}</Link>
        </div>
      </div>
    </div>
  );
}
export function CropCards() {
  return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{SHOWCASE.map((id) => <Card key={id} id={id} />)}</div>;
}

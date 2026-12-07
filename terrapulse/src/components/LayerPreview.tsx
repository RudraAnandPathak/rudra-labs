import { lazy, Suspense, useMemo } from "react";
import { InfoTip, KindBadge, Loading, StatusBadge } from "./ui";
import { api, useAsync } from "../lib/data";
import { fmtTime } from "../lib/format";

const MapView = lazy(() => import("./MapView"));

/** A compact map showing one satellite layer at its latest available date, with legend and caveats. */
export default function LayerPreview({ layerId, view, daysBack = 1, height = 320, caption }: { layerId: string; view?: { center: [number, number]; zoom: number }; daysBack?: number; height?: number; caption?: string }) {
  const st = useAsync(() => api.layers());
  const layer = st.status === "ready" ? st.data.layers.find(l => l.id === layerId) : undefined;
  const time = useMemo(() => {
    if (!layer?.time?.default) return undefined;
    if (layer.time.step === "P1M") return layer.time.default.slice(0, 10);
    const d = new Date(layer.time.default.slice(0, 10) + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - daysBack);
    const s = d.toISOString().slice(0, 10);
    return layer.time.start && s < layer.time.start ? layer.time.default.slice(0, 10) : s;
  }, [layer, daysBack]);
  const active = useMemo(() => (layer && layer.status === "operational" ? [{ layer, time, opacity: 0.9 }] : []), [layer, time]);
  if (st.status === "loading") return <div className="card"><Loading /></div>;
  if (!layer) return <div className="card card-pad text-sm text-mute">Layer “{layerId}” is not available in this build.</div>;
  return (
    <figure className="card overflow-hidden">
      {layer.status !== "operational" ? <div className="p-6"><StatusBadge status={layer.status} /> <span className="text-sm text-mute">{layer.error}</span></div> : (
        <div style={{ height }}>
          <Suspense fallback={<Loading label="Loading map" />}>
            <MapView className="h-full w-full" ariaLabel={`${layer.title} map`} active={active} view={view ?? { center: [10, 15], zoom: 0.9 }} baseDim={0.45} />
          </Suspense>
        </div>
      )}
      <figcaption className="space-y-2 border-t border-line p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-ink">{layer.title}<InfoTip label={`About ${layer.title}`}>{layer.description}</InfoTip></p>
          <KindBadge kind={layer.kind} />
        </div>
        {layer.legend_url && <img src={layer.legend_url} alt={`Colour scale for ${layer.title}`} loading="lazy" className="max-h-16 w-full rounded bg-white/90 object-contain p-1" />}
        {layer.legend && <div className="flex flex-wrap gap-3">{layer.legend.map(x => <span key={x.label} className="flex items-center gap-1 text-[11px] text-ink-2"><span className="h-2 w-3 rounded-sm" style={{ background: x.color }} />{x.label}</span>)}</div>}
        <p className="text-[11px] text-mute">{caption ?? layer.description} {time ? <>Imagery date: <span className="text-ink-2">{fmtTime(time)}</span>. </> : null}<span className="text-warn">Limitation: {layer.limitation}</span> Provider: <a className="link" href={layer.origin_url} target="_blank" rel="noopener noreferrer">{layer.provider}</a>.</p>
      </figcaption>
    </figure>
  );
}

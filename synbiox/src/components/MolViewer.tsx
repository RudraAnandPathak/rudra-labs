"use client";
import { useEffect, useRef, useState } from "react";
import { cx } from "./ui";

type Style = "cartoon" | "stick" | "sphere" | "surface" | "line";

/** 3Dmol.js viewer for real structural data (PDB/mmCIF/SDF). Loaded lazily, client-only. */
export function MolViewer({ data, format, kind, initialStyle }: { data: string; format: "pdb" | "cif" | "sdf"; kind: "protein" | "small"; initialStyle?: Style }) {
  const el = useRef<HTMLDivElement>(null);
  const viewer = useRef<unknown>(null);
  const [style, setStyle] = useState<Style>(initialStyle ?? (kind === "protein" ? "cartoon" : "stick"));
  const [err, setErr] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const $3Dmol = await import("3dmol");
        if (cancelled || !el.current) return;
        el.current.innerHTML = "";
        const v = $3Dmol.createViewer(el.current, { backgroundColor: "#080D1B", antialias: true } as never);
        v.addModel(data, format);
        viewer.current = v;
        applyStyle(v, style, kind);
        v.zoomTo();
        v.render();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "The 3D viewer could not start (WebGL may be unavailable).");
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, format, kind]);

  useEffect(() => {
    const v = viewer.current as { removeAllSurfaces: () => void; render: () => void } | null;
    if (!v) return;
    applyStyle(v, style, kind);
  }, [style, kind]);

  useEffect(() => {
    const v = viewer.current as { spin: (a: string | boolean) => void } | null;
    v?.spin(spinning ? "y" : false);
  }, [spinning]);

  const styles: Style[] = kind === "protein" ? ["cartoon", "stick", "sphere", "surface", "line"] : ["stick", "sphere", "line"];
  return (
    <div>
      <div className="relative rounded-xl overflow-hidden border border-line h-[460px] bg-navy">
        <div ref={el} className="absolute inset-0" role="img" aria-label="Interactive 3D molecular structure. Drag to rotate, scroll to zoom." />
        {err && <p className="absolute inset-0 grid place-items-center text-sm text-danger p-6 text-center">{err}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 mt-3" role="radiogroup" aria-label="Representation">
        {styles.map((s) => (
          <button key={s} role="radio" aria-checked={style === s} onClick={() => setStyle(s)} className={cx("h-8 px-3 rounded-lg text-[13px] border capitalize", style === s ? "border-cyan/60 text-cyan bg-cyan/10" : "border-line text-soft/80 hover:text-white")}>
            {s}
          </button>
        ))}
        <button onClick={() => setSpinning((x) => !x)} aria-pressed={spinning} className={cx("h-8 px-3 rounded-lg text-[13px] border ml-auto", spinning ? "border-cyan/60 text-cyan" : "border-line text-soft/80")}>
          {spinning ? "Stop rotation" : "Rotate"}
        </button>
      </div>
    </div>
  );
}

function applyStyle(v: unknown, style: Style, kind: "protein" | "small") {
  const viewer = v as {
    setStyle: (sel: object, st: object) => void;
    removeAllSurfaces: () => void;
    addSurface: (type: unknown, st: object, sel?: object) => void;
    render: () => void;
  };
  viewer.removeAllSurfaces();
  if (kind === "small") {
    const st = style === "sphere" ? { sphere: { scale: 0.35 }, stick: { radius: 0.15 } } : style === "line" ? { line: {} } : { stick: { radius: 0.18 }, sphere: { scale: 0.22 } };
    viewer.setStyle({}, st);
  } else if (style === "cartoon") {
    viewer.setStyle({}, { cartoon: { color: "spectrum" } });
    viewer.setStyle({ hetflag: true }, { stick: { colorscheme: "greenCarbon", radius: 0.2 } });
  } else if (style === "stick") viewer.setStyle({}, { stick: { radius: 0.15 } });
  else if (style === "sphere") viewer.setStyle({}, { sphere: {} });
  else if (style === "line") viewer.setStyle({}, { line: {} });
  else {
    viewer.setStyle({}, { cartoon: { color: "spectrum", opacity: 0.6 } });
    // 1 = $3Dmol.SurfaceType.VDW
    viewer.addSurface(1, { opacity: 0.75, color: "#00D5FF" });
  }
  viewer.render();
}

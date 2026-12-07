"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { getJson, ApiError } from "../lib/client/api";
import { useI18n } from "../lib/client/store";
import { Button, Input, Notice } from "./ui";

export interface Place { name: string; state: string | null; district: string | null; latitude: number; longitude: number }
export function PlaceSearch({ onPick }: { onPick: (p: Place) => void }) {
  const { tr } = useI18n();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Place[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function go(e?: { preventDefault: () => void }) {
    e?.preventDefault(); setBusy(true); setErr(null);
    try { const d = await getJson<{ places: Place[] }>(`/api/weather/geocode?q=${encodeURIComponent(q)}`); setRes(d.places); } catch (x) { setErr(x instanceof ApiError ? x.message : "Search failed."); setRes(null); } finally { setBusy(false); }
  }
  return (
    <div>
      <div className="flex gap-2" role="search" aria-label={tr("Search for a village or town", "गाँव या शहर खोजें")}>
        <div className="grow"><Input value={q} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (q.trim().length >= 2) void go(); } }} onChange={(e) => setQ(e.target.value)} placeholder={tr("Village or town, for example Lucknow", "गाँव या शहर, जैसे लखनऊ")} aria-label={tr("Village or town", "गाँव या शहर")} /></div>
        <Button type="button" onClick={() => void go()} variant="secondary" busy={busy} disabled={q.trim().length < 2}><Search className="size-4" aria-hidden />{tr("Search", "खोजें")}</Button>
      </div>
      {err && <div className="mt-2"><Notice tone="warn">{err}</Notice></div>}
      {res && (res.length === 0 ? <p className="mt-2 text-sm text-muted">{tr("No place found. Try another spelling, or tap the map.", "कोई जगह नहीं मिली। दूसरी वर्तनी आज़माएँ या नक्शे पर टैप करें।")}</p> : (
        <ul className="mt-2 divide-y divide-hair rounded-lg border border-line bg-surface">{res.map((p, i) => <li key={i}><button type="button" onClick={() => { onPick(p); setRes(null); }} className="min-h-11 w-full px-3 py-2 text-left text-sm hover:bg-leaf-wash"><span className="font-bold text-forest">{p.name}</span><span className="text-muted">{[p.district, p.state].filter(Boolean).length ? ` · ${[p.district, p.state].filter(Boolean).join(", ")}` : ""}</span></button></li>)}</ul>
      ))}
    </div>
  );
}

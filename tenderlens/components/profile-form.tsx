"use client";
import { useEffect, useState } from "react";
import { Plus, Trash2, Save } from "lucide-react";
import { EMPTY_PROFILE, type CompanyProfile, type Project } from "@/lib/core/types";
import { api } from "@/lib/client/api";
import { useToast, Busy } from "./ui";

const num = (v: string): number | undefined => { if (v.trim() === "") return undefined; const n = Number(v.replace(/,/g, "")); return Number.isFinite(n) && n >= 0 ? n : undefined; };
const show = (n?: number) => (n === undefined ? "" : String(n));
const list = (v: string) => v.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 40);

/** The company profile. Everything here is the user's own claim; the app never treats it as verified. */
export function ProfileForm({ onSaved, compact }: { onSaved?: (p: CompanyProfile) => void; compact?: boolean }) {
  const toast = useToast();
  const [p, setP] = useState<CompanyProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { api.getProfile().then((x) => setP(x ?? EMPTY_PROFILE)).catch((e: Error) => { setErr(e.message); setP(EMPTY_PROFILE); }); }, []);
  if (!p) return <Busy label="Loading profile" />;
  const set = (x: Partial<CompanyProfile>) => setP({ ...p, ...x });
  const setProj = (i: number, x: Partial<Project>) => set({ projects: p.projects.map((q, j) => (j === i ? { ...q, ...x } : q)) });

  const save = async () => {
    setSaving(true); setErr("");
    try { await api.saveProfile(p); toast("Company profile saved", "ok"); onSaved?.(p); } catch (e) { setErr((e as Error).message); } finally { setSaving(false); }
  };

  return (
    <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <p className="hint">These are your own statements. TenderLens compares them with the tender but cannot verify them, so results are marked as based on your claims.</p>
      <div className={`grid gap-4 ${compact ? "" : "md:grid-cols-2"}`}>
        <div className="field"><label htmlFor="pf-name">Company name</label><input id="pf-name" className="input" maxLength={160} value={p.companyName} onChange={(e) => set({ companyName: e.target.value })} /></div>
        <div className="field"><label htmlFor="pf-type">Business type</label><input id="pf-type" className="input" placeholder="For example Private Limited, Partnership, Proprietorship" maxLength={80} value={p.businessType} onChange={(e) => set({ businessType: e.target.value })} /></div>
        <div className="field"><label htmlFor="pf-years">Years in business</label><input id="pf-years" className="input" inputMode="decimal" value={show(p.yearsInBusiness)} onChange={(e) => set({ yearsInBusiness: num(e.target.value) })} /></div>
        <div className="field"><label htmlFor="pf-t1">Turnover, latest financial year (₹)</label><input id="pf-t1" className="input" inputMode="numeric" placeholder="For example 25000000" value={show(p.turnoverLatest)} onChange={(e) => set({ turnoverLatest: num(e.target.value) })} /></div>
        <div className="field"><label htmlFor="pf-t2">Average annual turnover (₹)</label><input id="pf-t2" className="input" inputMode="numeric" value={show(p.turnoverAvg)} onChange={(e) => set({ turnoverAvg: num(e.target.value) })} /><span className="hint">Over the period the tender asks about</span></div>
        <div className="field"><label htmlFor="pf-nw">Net worth (₹)</label><input id="pf-nw" className="input" inputMode="numeric" value={show(p.netWorth)} onChange={(e) => set({ netWorth: num(e.target.value) })} /></div>
        <div className="field"><label htmlFor="pf-cert">Certifications</label><input id="pf-cert" className="input" placeholder="ISO 9001, ISO 27001" value={p.certifications.join(", ")} onChange={(e) => set({ certifications: list(e.target.value) })} /><span className="hint">Separate with commas</span></div>
        <div className="field"><label htmlFor="pf-reg">Registrations</label><input id="pf-reg" className="input" placeholder="GST, PAN, EPF, ESIC" value={p.registrations.join(", ")} onChange={(e) => set({ registrations: list(e.target.value) })} /><span className="hint">Separate with commas</span></div>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <label className="flex items-center gap-2"><input type="checkbox" checked={p.isMsme} onChange={(e) => set({ isMsme: e.target.checked })} /> MSME</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={p.isStartup} onChange={(e) => set({ isStartup: e.target.checked })} /> Startup</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={p.notBlacklisted === true} onChange={(e) => set({ notBlacklisted: e.target.checked ? true : undefined })} /> Not blacklisted or debarred</label>
      </div>

      <fieldset className="grid gap-3 border-0 p-0 m-0">
        <legend className="label mb-1">Past projects</legend>
        {p.projects.length === 0 && <p className="hint">Add completed projects so TenderLens can compare them with experience clauses.</p>}
        {p.projects.map((q, i) => (
          <div key={q.id} className="card card-pad grid gap-3 md:grid-cols-[2fr_1.4fr_1fr_.8fr_auto] items-end">
            <div className="field"><label htmlFor={`pj-t-${i}`}>Project</label><input id={`pj-t-${i}`} className="input" maxLength={200} value={q.title} onChange={(e) => setProj(i, { title: e.target.value })} /></div>
            <div className="field"><label htmlFor={`pj-c-${i}`}>Client</label><input id={`pj-c-${i}`} className="input" maxLength={200} value={q.client} onChange={(e) => setProj(i, { client: e.target.value })} /></div>
            <div className="field"><label htmlFor={`pj-v-${i}`}>Value (₹)</label><input id={`pj-v-${i}`} className="input" inputMode="numeric" value={show(q.value)} onChange={(e) => setProj(i, { value: num(e.target.value) })} /></div>
            <div className="field"><label htmlFor={`pj-y-${i}`}>Year</label><input id={`pj-y-${i}`} className="input" inputMode="numeric" value={show(q.year)} onChange={(e) => { const n = num(e.target.value); setProj(i, { year: n && n >= 1950 && n <= 2100 ? Math.round(n) : undefined }); }} /></div>
            <div className="flex items-center gap-2"><label className="flex items-center gap-2 text-sm whitespace-nowrap"><input type="checkbox" checked={q.similar} onChange={(e) => setProj(i, { similar: e.target.checked })} /> Similar work</label><button type="button" className="btn btn-ghost btn-icon" aria-label={`Remove project ${q.title || i + 1}`} onClick={() => set({ projects: p.projects.filter((_, j) => j !== i) })}><Trash2 size={16} /></button></div>
          </div>
        ))}
        {p.projects.length < 60 && <div><button type="button" className="btn btn-sm" onClick={() => set({ projects: [...p.projects, { id: crypto.randomUUID().slice(0, 12), title: "", client: "", similar: false }] })}><Plus size={14} /> Add project</button></div>}
      </fieldset>

      <div className="field"><label htmlFor="pf-other">Anything else you want to remember</label><textarea id="pf-other" className="input" maxLength={2000} value={p.other} onChange={(e) => set({ other: e.target.value })} /></div>
      {err && <p role="alert" style={{ color: "var(--bad)" }}>{err}</p>}
      <div><button type="submit" className="btn btn-primary" disabled={saving}><Save size={16} /> {saving ? "Saving" : "Save profile"}</button></div>
    </form>
  );
}

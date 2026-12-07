"use client";
import { useEffect, useState } from "react";
import { Download, Trash2, Info, ShieldCheck, Sun, Moon } from "lucide-react";
import { PageHead } from "@/components/shell";
import { Confirm, Notice, useAsync, useToast } from "@/components/ui";
import { ProfileForm } from "@/components/profile-form";
import { Logo } from "@/components/brand";
import { api, downloadFrom } from "@/lib/client/api";
import { getPrefs, setPrefs, getTheme, setTheme, resetWorkspaceKey, storageWorks, type Prefs, type Theme } from "@/lib/client/storage";

export default function SettingsPage() {
  const toast = useToast();
  const [prefs, setP] = useState<Prefs>(getPrefs());
  const [theme, setT] = useState<Theme>("dark");
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState("");
  const [storage, setStorage] = useState(true);
  const health = useAsync(() => api.health(), []);
  useEffect(() => { setP(getPrefs()); setT(getTheme()); setStorage(storageWorks()); }, []);
  const upd = (x: Partial<Prefs>) => { const n = { ...prefs, ...x }; setP(n); setPrefs(n); };
  const ai = health.data?.services.ai;

  return (
    <div className="page">
      <PageHead title="Settings" sub="TenderLens has no accounts. Your tenders live in a private workspace tied to this browser." />
      <div className="grid gap-6 max-w-4xl">
        {!storage && <Notice tone="warn">This browser is blocking local storage, so your workspace key is kept only until you close this tab. Allow site data for this page to keep your tenders across visits.</Notice>}

        <section className="card card-pad grid gap-4" aria-labelledby="th"><h2 id="th" className="text-lg">Appearance</h2>
          <div className="flex gap-2" role="radiogroup" aria-label="Theme">
            {(["dark", "light"] as Theme[]).map((t) => <button key={t} role="radio" aria-checked={theme === t} className={`btn ${theme === t ? "btn-primary" : ""}`} onClick={() => { setTheme(t); setT(t); }}>{t === "dark" ? <Moon size={16} /> : <Sun size={16} />} {t === "dark" ? "Dark" : "Light"}</button>)}
          </div></section>

        <section className="card card-pad grid gap-4" aria-labelledby="pp"><h2 id="pp" className="text-lg">Processing preferences</h2>
          <label className="flex items-start gap-3"><input type="checkbox" className="mt-1" disabled={!ai} checked={prefs.aiEnabled && prefs.aiConsent} onChange={(e) => upd({ aiEnabled: e.target.checked, aiConsent: e.target.checked })} /><span><strong>Use Google Gemini</strong><span className="block t2 text-sm">Adds a second reading of each tender, written answers in the assistant, and AI summaries. When on, tender text is sent to Google&apos;s Gemini API. Every value it returns is kept only if its quote is found in your document.</span>{!ai && <span className="hint block mt-1">{health.loading ? "Checking the server." : "The AI service is not set up on this server."}</span>}</span></label>
          <p className="hint">With it off, everything still works from the built-in rules. Documents are always read in your browser first.</p></section>

        <section className="card card-pad grid gap-3" aria-labelledby="cp"><h2 id="cp" className="text-lg">Company profile</h2><p className="t2 text-sm">Used for the eligibility check on every tender.</p><ProfileForm /></section>

        <section className="card card-pad grid gap-4" aria-labelledby="dm"><h2 id="dm" className="text-lg">Data management</h2>
          <p className="t2 text-sm">Your tenders, files, checklists and profile are stored on Cloudflare (D1 and R2) under a random key kept in this browser. We do not know who you are. Anyone with the key can open the workspace, so do not share your browser profile. If you clear this browser&apos;s site data you lose the key and the workspace becomes unreachable.</p>
          <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => void downloadFrom("/workspace/export", "tenderlens-export.json").then(() => toast("Export started", "ok")).catch((e: Error) => toast(e.message, "err"))}><Download size={16} /> Export everything (JSON)</button><button className="btn btn-danger" onClick={() => setConfirm(true)}><Trash2 size={16} /> Delete all my data</button></div></section>

        <section className="card card-pad grid gap-3" aria-labelledby="ab"><h2 id="ab" className="text-lg flex items-center gap-2"><Info size={18} /> About</h2>
          <div className="flex items-center gap-3"><Logo size={44} /><div><div className="display text-xl font-semibold">TenderLens</div><div className="t2 text-sm">Understand Every Tender. Pursue Every Opportunity.</div></div></div>
          <p className="t2 text-sm prose-narrow">TenderLens helps Indian businesses read government tender documents. It extracts the requirements, dates and risks, and shows the page each came from. It is a product of <strong>Rudra Labs</strong>. It is not affiliated with any government portal, does not fetch live tenders, and does not give legal or procurement advice.</p>
          <p className="hint">Version {health.data?.version ?? "–"} · {ai ? "AI service available" : "rules-only mode"}</p></section>

        <section className="card card-pad grid gap-2" aria-labelledby="pv"><h2 id="pv" className="text-lg flex items-center gap-2"><ShieldCheck size={18} /> Privacy and safety</h2>
          <ul className="grid gap-1.5 pl-5 m-0 text-sm t2" style={{ listStyle: "disc" }}>
            <li>Files are checked by type and size before they are stored. Text inside a tender is treated as data, never as instructions.</li>
            <li>Gemini receives tender text only when you switch it on. No API key ever reaches your browser.</li>
            <li>Nothing here verifies your company claims, and nothing is an official decision.</li></ul></section>
      </div>

      <Confirm open={confirm} onClose={() => { setConfirm(false); setTyped(""); }} title="Delete all your data?" confirmLabel="Delete everything" danger
        body={<div className="grid gap-3"><p>This permanently removes every tender, file, checklist, report and your company profile from the server. It cannot be undone.</p><div className="field"><label htmlFor="dc">Type DELETE to confirm</label><input id="dc" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" /></div></div>}
        onConfirm={() => { if (typed !== "DELETE") { toast("Type DELETE to confirm. Nothing was deleted.", "err"); return; } api.deleteAll().then(() => { resetWorkspaceKey(); toast("All data deleted", "ok"); setTimeout(() => location.assign("/app/"), 900); }).catch((e: Error) => toast(e.message, "err")); }} />
    </div>
  );
}

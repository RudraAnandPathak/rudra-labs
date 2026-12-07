"use client";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { useStore } from "../../../../lib/client/store";
import { getJson } from "../../../../lib/client/api";
import { Button, Field, Notice, PageHeader, Section } from "../../../../components/ui";
import { NumInput } from "../../../../components/bill-editor";

export default function SettingsPage() {
  const { state, dispatch, clearAll, storageOk } = useStore();
  const [health, setHealth] = useState<{ ai: { configured: boolean; model: string | null } } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => { getJson("/api/health").then(setHealth).catch(() => setHealth(null)); }, []);
  const s = state.settings;
  return (
    <>
      <PageHeader title="Settings and privacy" intro="You decide what is kept and what is sent. There are no accounts." />
      {!storageOk && <div className="mb-6"><Notice tone="warn">This browser is blocking local storage, so your bills will be lost when you close the tab.</Notice></div>}
      <Section title="AI features">
        <label className="flex max-w-2xl items-start gap-3"><input type="checkbox" className="mt-1 size-5" checked={s.consentAi} onChange={(e) => dispatch({ type: "settings", patch: { consentAi: e.target.checked } })} /><span><span className="font-medium">Allow Google Gemini to read and explain my bills</span><span className="mt-1 block text-sm text-muted">Used to read scans and photos, import tariffs, and answer assistant questions. Only the text or images you submit are sent, never your name or account number to the assistant. Everything else works with this off.</span></span></label>
        <p className="mt-3 text-sm">{health ? (health.ai.configured ? `AI is configured on this server (${health.ai.model}).` : "AI is not configured on this server, so AI features are unavailable even if allowed.") : "Could not check the server."}</p>
      </Section>
      <Section title="Checking">
        <div className="grid max-w-xl gap-4 sm:grid-cols-2">
          <Field label="Rounding tolerance (₹)" hint="Differences up to this are treated as rounding"><NumInput value={s.tolerance} onChange={(v) => dispatch({ type: "settings", patch: { tolerance: v != null && v >= 0 ? v : 1 } })} /></Field>
          <Field label="Sanctioned load (kW)" hint="Used for per-kW fixed charges when a bill lacks it"><NumInput value={s.sanctionedLoadKw} onChange={(v) => dispatch({ type: "settings", patch: { sanctionedLoadKw: v } })} /></Field>
        </div>
      </Section>
      <Section title="Your data">
        <ul className="mb-4 max-w-2xl list-disc space-y-1 pl-5 text-sm text-muted">
          <li>Bills, history, tariffs and chat are saved only in this browser. BillSage's server stores none of it.</li>
          <li>Uploaded files are checked and discarded. Text PDFs are read in your browser.</li>
          <li>The server keeps anonymous request counters, as salted hashes, to limit abuse.</li>
        </ul>
        <p className="mb-3 text-sm">Saved now: {state.bills.length} bill(s), {state.history.length} history entries, {state.tariffs.length} tariff(s).</p>
        {!confirm ? <Button variant="danger" onClick={() => setConfirm(true)}><Trash2 className="size-4" /> Delete everything</Button> : (
          <div role="alertdialog" aria-label="Confirm deletion" className="max-w-lg rounded-lg border border-bad/40 bg-bad-wash p-4">
            <p className="text-sm font-medium">Delete all bills, history, tariffs, chat and settings from this browser? This cannot be undone.</p>
            <div className="mt-3 flex gap-3"><Button variant="danger" onClick={() => { clearAll(); setConfirm(false); setDone(true); }}>Yes, delete everything</Button><Button variant="secondary" onClick={() => setConfirm(false)}>Keep my data</Button></div>
          </div>
        )}
        {done && <p role="status" className="mt-3 text-sm font-medium text-ok">Everything was deleted from this browser.</p>}
      </Section>
    </>
  );
}

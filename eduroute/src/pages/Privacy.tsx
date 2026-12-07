import { useState } from "react";
import { Notice, PageHeader } from "../components/ui";
import { deleteAllLocalData, listStores } from "../lib/storage";

const LABEL: Record<string, string> = { saved: "Saved universities", recent: "Recently viewed", compare: "Comparison list", profile: "Your academic profile", applications: "Planner applications", "tracked-scholarships": "Scholarship deadlines you track", chats: "Counselor conversations", "counselor-scope": "Counselor answer mode", "search-history": "Search history" };
export default function Privacy() {
  const [stores, setStores] = useState(() => listStores()); const [confirm, setConfirm] = useState(false); const [done, setDone] = useState<number | null>(null);
  const del = () => { const n = deleteAllLocalData(); setStores(listStores()); setConfirm(false); setDone(n); };
  return (
    <div className="space-y-6">
      <PageHeader title="Privacy" lead="EduRoute has no accounts and no sign-in. This page says what stays on your device, what leaves it, and how to erase it." />
      <section className="panel panel-pad space-y-2" aria-labelledby="pv-1"><h2 id="pv-1">What stays in your browser</h2>
        <p className="text-[.95rem]">Your profile, saved universities, comparison list, planner, tracked scholarships, search history and counselor conversations are stored in this browser's local storage. They are not sent to EduRoute's servers and are not synced between devices. Opportunity Match, the Profile analyzer, the cost planner and the eligibility checker run entirely in your browser.</p>
        <table className="tbl"><caption className="sr-only">Data stored in this browser</caption><thead><tr><th>Stored item</th><th>Size</th></tr></thead><tbody>{stores.length === 0 ? <tr><td colSpan={2} className="text-muted">Nothing is stored in this browser right now.</td></tr> : stores.map((s) => <tr key={s.key}><td>{LABEL[s.key] ?? s.key}</td><td>{s.bytes.toLocaleString("en")} characters</td></tr>)}</tbody></table></section>
      <section className="panel panel-pad space-y-2" aria-labelledby="pv-2"><h2 id="pv-2">What is sent to AI services</h2>
        <p className="text-[.95rem]">Only when you use the AI counselor. Each question sends:</p>
        <ul className="list-disc space-y-1 pl-5 text-[.95rem]"><li>the text of your question and up to six recent messages from the same conversation;</li><li>excerpts of the EduRoute records that match the question (public, sourced facts).</li></ul>
        <p className="text-[.95rem]">In the mode “Records and general knowledge”, a question is also sent when no record matches it, so Gemini can answer from its own knowledge. Those answers are labelled and EduRoute has not verified them. In “EduRoute records only” a question is sent only when a record matches.</p>
        <p className="text-[.95rem]">Your saved profile, grades, test scores, nationality, budget and planner are <b>not</b> sent unless you type them into a question. Please do not type personal or sensitive details. Questions go through EduRoute's server to Google Gemini; Google processes them under its own terms. If the AI is not configured or fails, answers come from the records alone and nothing is sent to Google.</p></section>
      <section className="panel panel-pad space-y-2" aria-labelledby="pv-3"><h2 id="pv-3">What the server sees</h2>
        <p className="text-[.95rem]">The hosting provider (Cloudflare) handles requests and may keep standard network logs. To limit abuse of the counselor, EduRoute stores a one-way hash of your network address with a request count for a few minutes. It does not store the address itself, your questions or the answers. There are no analytics, advertising or tracking cookies.</p></section>
      <section className="panel panel-pad space-y-3" aria-labelledby="pv-4"><h2 id="pv-4">Delete all local data</h2>
        <p className="text-[.95rem]">This removes everything listed above from this browser. It cannot be undone, and EduRoute has no copy to restore.</p>
        {!confirm ? <div><button type="button" className="btn" onClick={() => setConfirm(true)} disabled={stores.length === 0}>Delete all local data</button></div> :
          <div className="flex flex-wrap items-center gap-3" role="alertdialog" aria-label="Confirm deletion"><span className="text-sm">Delete {stores.length} stored item{stores.length === 1 ? "" : "s"} permanently?</span><button type="button" className="btn text-bad" onClick={del}>Yes, delete everything</button><button type="button" className="btn" onClick={() => setConfirm(false)}>Cancel</button></div>}
        {done !== null && <p role="status" className="text-sm text-ok">Deleted {done} item{done === 1 ? "" : "s"}. Reload other open EduRoute tabs so they do not write old data back.</p>}</section>
      <Notice>Information from EduRoute is research support, not advice. Confirm anything that matters on the official page.</Notice>
    </div>
  );
}

"use client";
import { useMemo, useState } from "react";
import { ShieldAlert, Pencil } from "lucide-react";
import type { CompanyProfile } from "@/lib/core/types";
import { evaluateEligibility, eligibilityCounts, ELIGIBILITY_LABELS, ELIGIBILITY_NOTICE, hasEntries } from "@/lib/core/eligibility";
import type { EligibilityStatus } from "@/lib/core/types";
import type { DocFull } from "@/lib/client/api";
import { EvidenceTab } from "../evidence";
import { Notice, Modal } from "../ui";
import { ProfileForm } from "../profile-form";

const TONE: Record<EligibilityStatus, string> = { satisfied: "b-ok", potentially: "b-info", not_satisfied: "b-bad", verify: "b-warn" };
const ORDER: EligibilityStatus[] = ["not_satisfied", "verify", "potentially", "satisfied"];

export function Eligibility({ doc, profile, onProfile }: { doc: DocFull; profile: CompanyProfile | null; onProfile: (p: CompanyProfile) => void }) {
  const a = doc.analysis!;
  const [edit, setEdit] = useState(false);
  const ready = !!profile && hasEntries(profile);
  const results = useMemo(() => evaluateEligibility(a.requirements, ready ? profile : null, doc.estValue ?? undefined), [a, profile, ready, doc.estValue]);
  const counts = eligibilityCounts(results);
  const reqs = new Map(a.requirements.map((r) => [r.id, r]));

  return (
    <div className="grid gap-5">
      <Notice tone="warn"><strong>Not an official decision.</strong> {ELIGIBILITY_NOTICE}</Notice>

      {!ready ? (
        <div className="card card-pad grid gap-4"><div><h2 className="text-lg">Add your company details</h2><p className="mute prose-narrow mt-1">Eligibility is compared against what you enter. Until you do, every clause shows as needing verification.</p></div><ProfileForm onSaved={onProfile} /></div>
      ) : (
        <div className="card card-pad flex flex-wrap items-center justify-between gap-3">
          <div><div className="hint">Comparing against</div><div className="font-semibold">{profile!.companyName || "Your company profile"}</div><div className="hint">Figures are your own entries and have not been verified.</div></div>
          <button className="btn btn-sm" onClick={() => setEdit(true)}><Pencil size={14} /> Edit profile</button>
        </div>
      )}

      <div className="grid gap-3 grid-cols-2 md:grid-cols-4" aria-label="Summary of results">
        {ORDER.map((s) => <div key={s} className="card card-pad"><div className="display text-3xl font-semibold">{counts[s]}</div><span className={`badge mt-1 ${TONE[s]}`}>{ELIGIBILITY_LABELS[s]}</span></div>)}
      </div>

      {results.length === 0 ? <p className="mute">No eligibility clauses were recognised in this tender, so there is nothing to compare. Read the qualification section directly.</p> : (
        <div className="grid gap-3">
          {[...results].sort((x, y) => ORDER.indexOf(x.status) - ORDER.indexOf(y.status)).map((r) => {
            const q = reqs.get(r.requirementId);
            if (!q) return null;
            return (
              <article key={r.requirementId} className="card card-pad grid gap-2">
                <div className="flex flex-wrap items-center gap-2"><span className={`badge ${TONE[r.status]}`}>{ELIGIBILITY_LABELS[r.status]}</span><h3 className="text-base">{q.label}</h3><EvidenceTab evidence={q.evidence} /></div>
                <p className="t2 text-sm break-words"><span className="mute">Tender says: </span>{q.text}</p>
                <p className="text-sm"><span className="mute">Why: </span>{r.reason}</p>
                {r.userValue && <p className="hint">Your entry (unverified): {r.userValue}</p>}
              </article>
            );
          })}
        </div>
      )}
      <p className="hint flex items-center gap-2"><ShieldAlert size={14} /> Always confirm with the tendering authority before relying on this.</p>
      <Modal open={edit} onClose={() => setEdit(false)} title="Company profile"><ProfileForm compact onSaved={(p) => { onProfile(p); setEdit(false); }} /></Modal>
    </div>
  );
}

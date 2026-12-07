"use client";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Badge, Button, Field, Input, Notice, PageHeader, Panel, Select } from "../../../components/ui";
import { ServicePicker, Sources, T, VerifBadge } from "../../../components/service";
import { useI18n, useStore } from "../../../lib/client/store";
import { SERVICE_BY_ID } from "../../../lib/data";
import type { RuleField } from "../../../lib/data/types";
import { checkEligibility, type EligibilityProfile, type EligibilityStatus } from "../../../lib/engine/eligibility";

const LABEL: Record<RuleField, [string, string, "bool" | "num"]> = {
  residentOfUP: ["Do you live in Uttar Pradesh?", "क्या आप उत्तर प्रदेश के निवासी हैं?", "bool"],
  ageYears: ["Your age in years", "आपकी आयु (वर्ष)", "num"],
  landholdingFamily: ["Does your family hold cultivable land?", "क्या आपके परिवार के पास कृषि योग्य भूमि है?", "bool"],
  landHectares: ["Family landholding in hectares", "परिवार की भूमि (हेक्टेयर में)", "num"],
  inLandRecords2019: ["Was the land in your name or family's name in the land records on the official cut-off date?", "क्या भूमि आधिकारिक कट-ऑफ तिथि को भू-अभिलेख में आपके/परिवार के नाम थी?", "bool"],
  institutionalLandholder: ["Is the land held by an institution?", "क्या भूमि किसी संस्था के पास है?", "bool"],
  constitutionalPostHolder: ["Is any family member a current or former holder of a constitutional post?", "क्या परिवार का कोई सदस्य संवैधानिक पद पर है/रहा है?", "bool"],
  govtServiceOrPensioner: ["Is any family member a serving or retired government employee?", "क्या परिवार का कोई सदस्य सरकारी कर्मचारी या पेंशनभोगी है?", "bool"],
  coveredOtherSocialSecurity: ["Are you already covered by another pension or social security scheme?", "क्या आप पहले से किसी अन्य पेंशन/सामाजिक सुरक्षा योजना में हैं?", "bool"],
  learnerLicenceDays: ["Days since your learner licence was issued", "लर्नर लाइसेंस जारी होने को कितने दिन हुए", "num"],
};
const TONE: Record<EligibilityStatus, "good" | "watch" | "bad" | "info"> = { potentially_eligible: "good", ineligible: "bad", more_info_needed: "info", needs_official_verification: "watch" };
const NAME: Record<EligibilityStatus, [string, string]> = { potentially_eligible: ["Potentially eligible", "संभावित रूप से पात्र"], ineligible: ["Does not meet a stated criterion", "एक बताए गए मानदंड को पूरा नहीं करते"], more_info_needed: ["More information needed", "अधिक जानकारी चाहिए"], needs_official_verification: ["Needs official verification", "आधिकारिक सत्यापन आवश्यक"] };

function Checker() {
  const { tr, t } = useI18n();
  const { state, dispatch } = useStore();
  const router = useRouter();
  const sp = useSearchParams();
  const id = sp.get("service") ?? "";
  const s = SERVICE_BY_ID[id];
  const [p, setP] = useState<EligibilityProfile>(state.profile);
  const [done, setDone] = useState(false);
  const fields = useMemo(() => [...new Set((s?.rules ?? []).map((r) => r.field))], [s]);
  const result = useMemo(() => (s && done ? checkEligibility(s, p) : null), [s, p, done]);
  const set = (f: RuleField, v: boolean | number | undefined) => { setDone(false); setP((o) => { const n = { ...o } as Record<string, unknown>; if (v === undefined) delete n[f]; else n[f] = v; return n as EligibilityProfile; }); };
  return (
    <>
      <PageHeader title={tr("Eligibility checker", "पात्रता जाँच")} intro={tr("This compares your answers with the criteria the official pages state. It cannot decide eligibility: only the authority can. Your answers stay on this device.", "यह आपके उत्तरों को आधिकारिक पृष्ठों के मानदंडों से मिलाता है। पात्रता का निर्णय केवल प्राधिकारी कर सकता है। आपके उत्तर इसी डिवाइस पर रहते हैं।")} />
      <div className="max-w-2xl">
        <ServicePicker value={id} onChange={(v) => { setDone(false); router.replace(v ? `/app/eligibility/?service=${v}` : "/app/eligibility/"); }} />
        {s && (
          <div className="mt-6">
            <div className="mb-4 flex flex-wrap items-center gap-2"><VerifBadge v={s.verification} /></div>
            {fields.length === 0 ? (
              <Notice title={tr("No machine-checkable criteria for this service", "इस सेवा के लिए जाँचने योग्य मानदंड नहीं हैं")}>
                {tr("The official pages we read do not give criteria we can check against your answers. We will not guess. Read what is stated, then confirm with the authority.", "हमारे पढ़े आधिकारिक पृष्ठ ऐसे मानदंड नहीं देते जिन्हें आपके उत्तरों से मिलाया जा सके। हम अनुमान नहीं लगाएँगे। जो बताया गया है उसे पढ़ें और प्राधिकारी से पुष्टि करें।")}
                {s.eligibilityText.length > 0 && <ul className="mt-2 list-disc pl-5">{s.eligibilityText.map((e, i) => <li key={i}><T v={e.text} /></li>)}</ul>}
              </Notice>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); dispatch({ type: "profile", profile: p }); setDone(true); }} className="space-y-4">
                {fields.map((f) => {
                  const [en, hi, kind] = LABEL[f];
                  const v = (p as Record<string, unknown>)[f];
                  return kind === "bool" ? (
                    <Field key={f} label={tr(en, hi)}>
                      <Select value={v === undefined ? "" : v ? "yes" : "no"} onChange={(e) => set(f, e.target.value === "" ? undefined : e.target.value === "yes")}>
                        <option value="">{tr("I do not know / skip", "पता नहीं / छोड़ें")}</option><option value="yes">{tr("Yes", "हाँ")}</option><option value="no">{tr("No", "नहीं")}</option>
                      </Select>
                    </Field>
                  ) : (
                    <Field key={f} label={tr(en, hi)}><Input type="number" inputMode="decimal" min={0} step="any" value={typeof v === "number" ? v : ""} onChange={(e) => set(f, e.target.value === "" ? undefined : Number(e.target.value))} /></Field>
                  );
                })}
                <Button type="submit">{tr("Check against stated criteria", "बताए गए मानदंडों से जाँचें")}</Button>
              </form>
            )}
          </div>
        )}
      </div>
      {result && s && (
        <section aria-live="polite" className="mt-8 max-w-3xl">
          <Panel>
            <Badge tone={TONE[result.status]}>{tr(...NAME[result.status])}</Badge>
            <h2 className="mt-3 text-xl font-extrabold text-navy"><T v={result.headline} /></h2>
            {result.explanation.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">{result.explanation.map((e, i) => <li key={i}><T v={e} /></li>)}</ul>}
            {result.conflicts.length > 0 && <div className="mt-4"><Notice tone="warn" title={tr("Your answers conflict", "आपके उत्तर आपस में मेल नहीं खाते")}><ul className="list-disc pl-5">{result.conflicts.map((c, i) => <li key={i}><T v={c} /></li>)}</ul></Notice></div>}
            <h3 className="mt-5 font-bold">{tr("Criterion by criterion", "मानदंड-दर-मानदंड")}</h3>
            <ul className="mt-2 divide-y divide-hair">{result.checks.map((c) => <li key={c.ruleId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[15px]"><span><T v={c.label} /></span><Badge tone={c.result === "pass" ? "good" : c.result === "fail" ? (c.exceptions ? "watch" : "bad") : "info"}>{c.result === "pass" ? tr("Meets", "पूरा") : c.result === "fail" ? tr("Does not meet", "पूरा नहीं") : tr("Unknown", "अज्ञात")}</Badge></li>)}</ul>
            <Notice title={tr("Not a decision", "यह निर्णय नहीं है")}>{tr("This result is only a comparison with published criteria. The department decides eligibility after it checks your documents.", "यह परिणाम केवल प्रकाशित मानदंडों से तुलना है। विभाग आपके दस्तावेज़ जाँचकर पात्रता तय करता है।")}</Notice>
            {result.officialCheckUrl && <p className="mt-3"><a className="inline-flex items-center gap-1.5 font-bold text-royal-deep underline" href={result.officialCheckUrl} target="_blank" rel="noopener noreferrer">{tr("Verify on the official page", "आधिकारिक पृष्ठ पर पुष्टि करें")}<ExternalLink className="size-4" aria-hidden /></a></p>}
          </Panel>
          <Sources ids={s.sources} />
        </section>
      )}
    </>
  );
}
export default function Page() { return <Suspense fallback={null}><Checker /></Suspense>; }

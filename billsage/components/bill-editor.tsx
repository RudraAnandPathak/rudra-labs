"use client";
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { BillSchema, CHARGE_CATEGORIES, UNIT_LABEL, UTILITIES, type Bill, type Charge } from "../lib/schema";
import { parseAmount } from "../lib/money";
import { isValidIsoDate } from "../lib/dates";
import { Button, Field, Input, Select, cx } from "./ui";

export function NumInput({ value, onChange, label, ...rest }: { value: number | null | undefined; onChange: (v: number | null) => void; label?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [draft, setDraft] = useState(value == null ? "" : String(value));
  useEffect(() => {
    if (parseAmount(draft) !== (value ?? null) && !(draft.trim() === "" && value == null)) setDraft(value == null ? "" : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <Input
      {...rest}
      aria-label={label}
      inputMode="decimal"
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value);
        const t = e.target.value.trim();
        onChange(t === "" ? null : parseAmount(t));
      }}
    />
  );
}

const CAT_LABEL: Record<string, string> = { energy: "Energy / usage", fixed: "Fixed", tax: "Tax", duty: "Duty", subsidy: "Subsidy (negative)", late_fee: "Late fee", adjustment: "Adjustment", other: "Other", previous_dues: "Previous dues" };

export function newCharge(): Charge {
  return { id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, label: "", category: "energy", amount: 0 };
}

export function blankBill(utility: Bill["utility"] = "electricity"): Bill {
  return BillSchema.parse({ id: `bill-${Date.now().toString(36)}`, utility, charges: [], createdAt: new Date().toISOString() });
}

export function BillEditor({ bill, onChange, onSave, saveLabel = "Save bill" }: { bill: Bill; onChange: (b: Bill) => void; onSave: (b: Bill) => void; saveLabel?: string }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const u = UNIT_LABEL[bill.utility];
  const set = <K extends keyof Bill>(k: K, v: Bill[K]) => onChange({ ...bill, [k]: v });
  const flag = (f: string) => {
    const p = bill.provenance[f];
    if (!p) return undefined;
    return p.groundedInText === false ? "Not found in the document text" : undefined;
  };
  const note = (f: string) => {
    const p = bill.provenance[f];
    if (p?.source === "ai") return p.groundedInText ? "Read by AI, found in the document" : "Read by AI from an image: check it";
    if (p?.source === "heuristic") return "Read from the document";
    return undefined;
  };
  const date = (f: "periodStart" | "periodEnd" | "issueDate" | "dueDate", label: string) => (
    <Field label={label} error={errors[f]} hint={bill[f] ? note(f) : "Not found: add it if you can"}>
      <Input type="date" value={bill[f] ?? ""} onChange={(e) => set(f, e.target.value || null)} />
    </Field>
  );
  const num = (f: "previousReading" | "currentReading" | "multiplier" | "unitsConsumed" | "statedCurrentCharges" | "statedTotalPayable" | "previousBillAmount" | "sanctionedLoadKw", label: string, hint?: string) => (
    <Field label={label} error={errors[f]} hint={bill[f] != null ? (note(f) ?? hint) : `Not found${hint ? `. ${hint}` : ""}`}>
      <NumInput value={bill[f] as number | null} onChange={(v) => set(f, v as never)} />
    </Field>
  );
  const setCharge = (id: string, patch: Partial<Charge>) => set("charges", bill.charges.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  const save = () => {
    const errs: Record<string, string> = {};
    for (const f of ["periodStart", "periodEnd", "issueDate", "dueDate"] as const) if (bill[f] && !isValidIsoDate(bill[f]!)) errs[f] = "Use a real date";
    const parsed = BillSchema.safeParse({ ...bill, charges: bill.charges.filter((c) => c.label.trim() || c.amount !== 0).map((c) => ({ ...c, label: c.label.trim() || "Unnamed charge" })) });
    if (!parsed.success) for (const i of parsed.error.issues) errs[String(i.path[0])] = i.message;
    setErrors(errs);
    if (Object.keys(errs).length === 0 && parsed.success) onSave(parsed.data);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="space-y-8"
    >
      <fieldset className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <legend className="mb-3 text-lg font-semibold">About the bill</legend>
        <Field label="Utility">
          <Select value={bill.utility} onChange={(e) => set("utility", e.target.value as Bill["utility"])}>
            {UTILITIES.map((x) => (
              <option key={x} value={x}>
                {x[0].toUpperCase() + x.slice(1)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Provider">
          <Input value={bill.provider ?? ""} onChange={(e) => set("provider", e.target.value || null)} />
        </Field>
        <Field label="Account or consumer number" hint="Used only to label this bill. It is never sent to the AI assistant.">
          <Input value={bill.accountNumber ?? ""} onChange={(e) => set("accountNumber", e.target.value || null)} />
        </Field>
        <Field label="State">
          <Input value={bill.state ?? ""} onChange={(e) => set("state", e.target.value || null)} />
        </Field>
        <Field label="Consumer category" hint="For example domestic or commercial">
          <Input value={bill.consumerCategory ?? ""} onChange={(e) => set("consumerCategory", e.target.value || null)} />
        </Field>
        {bill.utility === "electricity" && num("sanctionedLoadKw", "Sanctioned load (kW)")}
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <legend className="mb-3 text-lg font-semibold">Dates</legend>
        {date("periodStart", "Billing period start")}
        {date("periodEnd", "Billing period end")}
        {date("issueDate", "Bill date")}
        {date("dueDate", "Due date")}
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <legend className="mb-3 text-lg font-semibold">Consumption</legend>
        {num("previousReading", "Previous reading")}
        {num("currentReading", "Current reading")}
        {num("multiplier", "Multiplying factor", "Usually 1")}
        {num("unitsConsumed", `Units billed (${u})`)}
        <Field label="Meter digits" hint="Only needed if the meter rolled over past its last digit">
          <Select value={bill.meterDigits ?? ""} onChange={(e) => set("meterDigits", e.target.value ? Number(e.target.value) : null)}>
            <option value="">Not sure</option>
            {[4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                {n} digits
              </option>
            ))}
          </Select>
        </Field>
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-lg font-semibold">Charges as printed</legend>
        <div className="space-y-3">
          {bill.charges.length === 0 && <p className="text-sm text-muted">No itemised charges found. Add each line from the bill to check the totals.</p>}
          {bill.charges.map((c) => (
            <div key={c.id} className="grid items-end gap-2 rounded-lg border border-line bg-surface p-3 sm:grid-cols-[1fr_9.5rem_7rem_6rem_6rem_auto]">
              <Field label="Description">
                <Input value={c.label} onChange={(e) => setCharge(c.id, { label: e.target.value })} />
              </Field>
              <Field label="Type">
                <Select value={c.category} onChange={(e) => setCharge(c.id, { category: e.target.value as Charge["category"] })}>
                  {CHARGE_CATEGORIES.map((k) => (
                    <option key={k} value={k}>
                      {CAT_LABEL[k]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Amount (₹)">
                <NumInput value={c.amount} onChange={(v) => setCharge(c.id, { amount: v ?? 0 })} />
              </Field>
              <Field label="Units">
                <NumInput value={c.quantity} onChange={(v) => setCharge(c.id, { quantity: v })} />
              </Field>
              <Field label="Rate">
                <NumInput value={c.rate} onChange={(v) => setCharge(c.id, { rate: v, rateUnit: c.rateUnit ?? "per_unit" })} />
              </Field>
              <Button type="button" variant="ghost" aria-label={`Remove ${c.label || "charge"}`} onClick={() => set("charges", bill.charges.filter((x) => x.id !== c.id))}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
          <Button type="button" variant="secondary" onClick={() => set("charges", [...bill.charges, newCharge()])}>
            <Plus className="size-4" /> Add a charge
          </Button>
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 text-lg font-semibold">Totals as printed</legend>
        {num("statedCurrentCharges", "Current charges total (₹)", "Total of this period's charges")}
        {num("previousBillAmount", "Previous dues (₹)")}
        {num("statedTotalPayable", "Total payable (₹)")}
      </fieldset>

      {Object.keys(errors).length > 0 && (
        <p role="alert" className="text-sm font-medium text-bad">
          Fix the highlighted fields to continue.
        </p>
      )}
      <Button type="submit">{saveLabel}</Button>
    </form>
  );
}

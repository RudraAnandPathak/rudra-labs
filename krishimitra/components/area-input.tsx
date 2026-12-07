"use client";
import { AREA_UNITS, type Area, type AreaUnit } from "../lib/units";
import { useI18n } from "../lib/client/store";
import { Field, Input, Select } from "./ui";

export function AreaInput({ value, onChange }: { value: Area; onChange: (a: Area) => void }) {
  const { t, tr } = useI18n();
  const unit = AREA_UNITS.find((u) => u.id === value.unit)!;
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={tr("Area", "क्षेत्रफल")}><Input type="number" inputMode="decimal" min="0" step="any" value={value.value} onChange={(e) => onChange({ ...value, value: Number(e.target.value) })} /></Field>
        <Field label={tr("Unit", "इकाई")}><Select value={value.unit} onChange={(e) => onChange({ ...value, unit: e.target.value as AreaUnit })}>{AREA_UNITS.map((u) => <option key={u.id} value={u.id}>{t(u.label)}</option>)}</Select></Field>
        {value.unit === "bigha_custom" && <Field label={tr("One bigha in m²", "एक बीघा वर्ग मीटर में")}><Input type="number" inputMode="decimal" min="1" step="any" value={value.customBighaM2 ?? ""} onChange={(e) => onChange({ ...value, customBighaM2: e.target.value ? Number(e.target.value) : null })} /></Field>}
      </div>
      <p className="mt-2 text-xs text-muted">{t(unit.explain)}</p>
    </div>
  );
}

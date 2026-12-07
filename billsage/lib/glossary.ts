export interface GlossaryEntry {
  term: string;
  plain: string;
  appliesTo: "all" | "electricity" | "water" | "gas";
}

/** Plain-language explanations of common bill terms. General definitions, not statements about any one provider's tariff. */
export const GLOSSARY: GlossaryEntry[] = [
  { term: "Energy charges", appliesTo: "electricity", plain: "The cost of the electricity you actually used. Usually units (kWh) multiplied by a rate, and often the rate rises in steps called slabs as you use more." },
  { term: "Fixed charges", appliesTo: "all", plain: "A set amount you pay every billing period no matter how much you use. For electricity it often depends on your sanctioned load; it covers the cost of keeping the connection available." },
  { term: "Sanctioned load", appliesTo: "electricity", plain: "The maximum power, in kW, your connection is approved for. Some fixed charges are calculated per kW of sanctioned load." },
  { term: "Slab", appliesTo: "all", plain: "A band of consumption with its own rate, for example the first 100 units at one rate and the next 100 at a higher rate." },
  { term: "Electricity duty", appliesTo: "electricity", plain: "A state government levy added to the bill, usually a percentage of the energy and sometimes the fixed charges." },
  { term: "Fuel / power purchase adjustment", appliesTo: "electricity", plain: "An extra charge or credit, per unit or as a percentage, that passes on changes in the provider's cost of buying power since the tariff was set." },
  { term: "Meter reading", appliesTo: "all", plain: "The number shown on your meter. Units used equal the current reading minus the previous reading, multiplied by the meter's multiplying factor if it has one." },
  { term: "Multiplying factor (MF)", appliesTo: "electricity", plain: "A number some meters need to convert the displayed reading into actual units. Most household meters use 1." },
  { term: "Subsidy", appliesTo: "all", plain: "A reduction in your bill funded by the government or the provider. It appears as a negative amount." },
  { term: "Previous dues / arrears", appliesTo: "all", plain: "Unpaid amounts carried over from earlier bills. They add to what you must pay but are not part of this period's charges." },
  { term: "Late payment surcharge", appliesTo: "all", plain: "A penalty added when an earlier bill was paid after its due date." },
  { term: "Billing period", appliesTo: "all", plain: "The dates the bill covers. Periods of different lengths make bills hard to compare, so BillSage also shows consumption per day." },
  { term: "Estimated reading", appliesTo: "all", plain: "A bill based on a guess of your usage because the meter was not read. A later actual reading usually corrects it." },
  { term: "Rounding", appliesTo: "all", plain: "Providers often round the final amount to the nearest rupee, so small differences of under a rupee are normal." },
];

export function glossaryFor(utility: "electricity" | "water" | "gas"): GlossaryEntry[] {
  return GLOSSARY.filter((g) => g.appliesTo === "all" || g.appliesTo === utility);
}

export function explainCategory(category: string): string {
  const map: Record<string, string> = {
    energy: "Energy charges: the cost of the units you used.",
    fixed: "Fixed charges: a set amount per billing period regardless of use.",
    tax: "Taxes: levied by government on top of the provider's charges.",
    duty: "Duties: state levies such as electricity duty.",
    subsidy: "Subsidies and discounts: reductions applied to your bill.",
    late_fee: "Late fees: penalties for paying earlier bills after the due date.",
    adjustment: "Adjustments: corrections, rounding or credits from earlier periods.",
    other: "Other charges: items that do not fit the categories above.",
    previous_dues: "Previous dues: unpaid amounts carried over from earlier bills.",
  };
  return map[category] ?? category;
}

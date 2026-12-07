// WHO Global Health Observatory (GHO) OData API.
import { ApiError, asArray, upstreamJson } from "../core";

const GHO = "https://ghoapi.azureedge.net/api";
export const GHO_SOURCE = { name: "WHO Global Health Observatory (GHO) OData API", url: "https://www.who.int/data/gho/info/gho-odata-api" };

export interface IndicatorDef {
  code: string;
  label: string;
  unit: string;
  category: "Life expectancy" | "Mortality" | "Infectious disease" | "Noncommunicable disease" | "Risk factors" | "Health systems" | "Environment";
  definition: string;
  dim1?: string;
  dim2?: string;
  higherIsBetter: boolean;
}

// Every code below was verified against the live GHO Indicator endpoint. Definitions paraphrase WHO metadata.
export const INDICATORS: IndicatorDef[] = [
  { code: "WHOSIS_000001", label: "Life expectancy at birth", unit: "years", category: "Life expectancy", dim1: "SEX_BTSX", higherIsBetter: true,
    definition: "Average number of years a newborn would live if current age-specific mortality rates stayed constant throughout their life. Both sexes." },
  { code: "WHOSIS_000002", label: "Healthy life expectancy (HALE) at birth", unit: "years", category: "Life expectancy", dim1: "SEX_BTSX", higherIsBetter: true,
    definition: "Average number of years a newborn can expect to live in full health, adjusting life expectancy for years lived with disease or injury. Both sexes." },
  { code: "WHOSIS_000015", label: "Life expectancy at age 60", unit: "years", category: "Life expectancy", dim1: "SEX_BTSX", higherIsBetter: true,
    definition: "Average further years of life expected for a person who has reached age 60, under current mortality rates. Both sexes." },
  { code: "MDG_0000000001", label: "Infant mortality rate", unit: "per 1,000 live births", category: "Mortality", dim1: "SEX_BTSX", higherIsBetter: false,
    definition: "Probability of a child born in a given year dying before reaching age one, expressed per 1,000 live births. Both sexes." },
  { code: "MDG_0000000007", label: "Under-five mortality rate", unit: "per 1,000 live births", category: "Mortality", dim1: "SEX_BTSX", higherIsBetter: false,
    definition: "Probability of a child dying between birth and exact age five, expressed per 1,000 live births. Both sexes." },
  { code: "MDG_0000000026", label: "Maternal mortality ratio", unit: "per 100,000 live births", category: "Mortality", higherIsBetter: false,
    definition: "Maternal deaths during pregnancy or within 42 days of its end, from causes related to or aggravated by pregnancy, per 100,000 live births (modelled estimate)." },
  { code: "NCDMORT3070", label: "Premature NCD mortality (age 30–70)", unit: "%", category: "Noncommunicable disease", dim1: "SEX_BTSX", higherIsBetter: false,
    definition: "Probability (%) of dying between exact ages 30 and 70 from cardiovascular disease, cancer, diabetes or chronic respiratory disease (SDG 3.4.1). Both sexes." },
  { code: "NCD_DIABETES_PREVALENCE_AGESTD", label: "Diabetes prevalence (age-standardised, 18+)", unit: "%", category: "Noncommunicable disease", dim1: "SEX_BTSX", dim2: "AGEGROUP_YEARS18-PLUS", higherIsBetter: false,
    definition: "Age-standardised estimate of the share of adults aged 18+ with diabetes (NCD-RisC/WHO modelled estimates). Both sexes." },
  { code: "NCD_BMI_30A", label: "Adult obesity (BMI ≥ 30, age-standardised)", unit: "%", category: "Risk factors", dim1: "SEX_BTSX", dim2: "AGEGROUP_YEARS18-PLUS", higherIsBetter: false,
    definition: "Age-standardised share of adults aged 18+ with a body-mass index of 30 kg/m² or more (modelled estimate). Both sexes." },
  { code: "SA_0000001688", label: "Alcohol consumption per capita (15+)", unit: "litres of pure alcohol", category: "Risk factors", dim1: "SEX_BTSX", higherIsBetter: false,
    definition: "Total (recorded plus unrecorded) alcohol consumed per person aged 15+, in litres of pure alcohol, three-year average (SDG 3.5.2)." },
  { code: "MDG_0000000020", label: "Tuberculosis incidence", unit: "per 100,000 population", category: "Infectious disease", higherIsBetter: false,
    definition: "Estimated number of new and relapse tuberculosis cases arising in a year, per 100,000 population." },
  { code: "MALARIA_EST_INCIDENCE", label: "Malaria incidence", unit: "per 1,000 population at risk", category: "Infectious disease", higherIsBetter: false,
    definition: "Estimated new malaria cases per 1,000 people at risk of malaria. Countries without malaria transmission have no value." },
  { code: "WHS4_100", label: "DTP3 immunisation coverage", unit: "% of 1-year-olds", category: "Health systems", higherIsBetter: true,
    definition: "Share of 1-year-olds who received three doses of diphtheria-tetanus-pertussis vaccine (WHO/UNICEF estimates, WUENIC)." },
  { code: "MCV2", label: "Measles second-dose (MCV2) coverage", unit: "% of children", category: "Health systems", higherIsBetter: true,
    definition: "Share of children receiving a second dose of measles-containing vaccine by the nationally recommended age (WUENIC)." },
  { code: "UHC_INDEX_REPORTED", label: "UHC service coverage index", unit: "index (0–100)", category: "Health systems", higherIsBetter: true,
    definition: "Composite index of coverage of essential health services (SDG 3.8.1), from 0 to 100." },
  { code: "HWF_0001", label: "Medical doctors", unit: "per 10,000 population", category: "Health systems", higherIsBetter: true,
    definition: "Number of medical doctors (generalists and specialists) per 10,000 population, as reported by countries to the National Health Workforce Accounts." },
  { code: "SDGPM25", label: "Fine particulate matter (PM2.5)", unit: "µg/m³ (annual mean)", category: "Environment", dim1: "RESIDENCEAREATYPE_TOTL", higherIsBetter: false,
    definition: "Population-weighted annual mean concentration of fine particulate matter (PM2.5) for the total (urban + rural) area (modelled estimate)." },
];

export interface IndicatorPoint {
  iso3: string;
  region?: string;
  year: number;
  value: number;
  low?: number | null;
  high?: number | null;
}

interface GhoRow {
  SpatialDim: string;
  ParentLocation?: string;
  TimeDim: number;
  Dim1?: string | null;
  Dim2?: string | null;
  NumericValue?: number | null;
  Low?: number | null;
  High?: number | null;
  Date?: string;
}

export async function indicatorData(code: string) {
  const def = INDICATORS.find((i) => i.code === code);
  if (!def) throw new ApiError(400, "invalid_input", "Unknown indicator code.");
  const filters = ["SpatialDimType eq 'COUNTRY'"];
  if (def.dim1) filters.push(`Dim1 eq '${def.dim1}'`);
  if (def.dim2) filters.push(`Dim2 eq '${def.dim2}'`);
  const url = `${GHO}/${def.code}?$filter=${encodeURIComponent(filters.join(" and "))}&$select=SpatialDim,ParentLocation,TimeDim,Dim1,Dim2,NumericValue,Low,High,Date`;
  const data = await upstreamJson<{ value?: GhoRow[] }>(url, { source: "WHO GHO", timeoutMs: 25000 });
  const thisYear = new Date().getUTCFullYear();
  const points: IndicatorPoint[] = [];
  let lastModified = "";
  for (const r of asArray(data?.value)) {
    if (r.NumericValue === null || r.NumericValue === undefined) continue;
    if (r.TimeDim > thisYear) continue; // exclude projections
    points.push({ iso3: r.SpatialDim, region: r.ParentLocation, year: r.TimeDim, value: Number(r.NumericValue), low: r.Low, high: r.High });
    if (r.Date && r.Date > lastModified) lastModified = r.Date;
  }
  const years = [...new Set(points.map((p) => p.year))].sort((a, b) => a - b);
  return { indicator: def, points, years, whoLastModified: lastModified || null, source: { ...GHO_SOURCE, dataUrl: `https://www.who.int/data/gho/data/indicators/indicator-details/GHO/${def.code}` } };
}

import type { Bi } from "../i18n";
import type { State } from "../client/store";
import { Report, loadFonts } from "./pdf";
import { areaInAll, fmt } from "../units";
import { CROPS, SEASONS, SOIL_TYPES, type Season, type SoilType } from "../data/crops";
import { analyzeSoil, LEVEL_LABEL } from "../soil";
import { advise, SUITABILITY_LABEL } from "../advisor";
import { calculateIrrigation } from "../irrigation";
import { generateCalendar } from "../calendar";
import { calculateEconomics, COST_LABEL } from "../economics";
import { SCHEMES, SCHEME_DATA_NOTE } from "../data/schemes";
import { MARKET_NOTE } from "../market";
import { ELIGIBILITY_DISCLAIMER } from "../schemes";

export type Lang = "en" | "hi";
export interface ReportType { id: string; title: Bi; desc: Bi; needs: (s: State) => string | null; needsSeason?: boolean }
const b = (en: string, hi: string): Bi => ({ en, hi });
export const REPORTS: ReportType[] = [
  { id: "farm", title: b("Farm profile", "खेत प्रोफ़ाइल"), desc: b("Your farm details, area in every unit and plots.", "आपके खेत का ब्योरा, हर इकाई में क्षेत्रफल और प्लॉट।"), needs: (s) => (s.farm ? null : "farm") },
  { id: "soil", title: b("Soil report", "मिट्टी रिपोर्ट"), desc: b("Each soil value with its level, meaning and the range source.", "हर मिट्टी मान, उसका स्तर, मतलब और सीमा का स्रोत।"), needs: (s) => (s.soil ? null : "soil") },
  { id: "crops", title: b("Crop suitability", "फसल उपयुक्तता"), desc: b("Crops that suit your season, soil and water. Not a yield or income forecast.", "आपके मौसम, मिट्टी और पानी के अनुकूल फसलें। उपज या आय का अनुमान नहीं।"), needs: (s) => (s.farm ? null : "farm"), needsSeason: true },
  { id: "irrigation", title: b("Irrigation plan", "सिंचाई योजना"), desc: b("Water need for your first crop from the loaded forecast.", "लोड किए पूर्वानुमान से आपकी पहली फसल की पानी की ज़रूरत।"), needs: (s) => (!s.farm?.crops[0] ? "crop" : !s.weather || s.weather.meanEt0 === null ? "weather" : null) },
  { id: "weather", title: b("Weather summary", "मौसम सार"), desc: b("The forecast summary you loaded, with source and time.", "आपका लोड किया पूर्वानुमान सार, स्रोत और समय के साथ।"), needs: (s) => (s.weather ? null : "weather") },
  { id: "market", title: b("Market summary", "बाज़ार सार"), desc: b("The mandi prices you loaded, with source and date.", "आपके लोड किए मंडी भाव, स्रोत और तारीख़ के साथ।"), needs: (s) => (s.market ? null : "market") },
  { id: "calendar", title: b("Crop calendar", "फसल कैलेंडर"), desc: b("Task schedule for each crop you added, with what is done.", "आपकी जोड़ी हर फसल का कार्य कार्यक्रम, क्या हो चुका है सहित।"), needs: (s) => (s.calendars.length ? null : "calendar") },
  { id: "economics", title: b("Cost and profit scenarios", "लागत और मुनाफ़ा परिदृश्य"), desc: b("Your scenarios side by side, from your own inputs.", "आपके परिदृश्य साथ-साथ, आपके अपने इनपुट से।"), needs: (s) => (s.scenarios.length ? null : "economics") },
  { id: "schemes", title: b("Scheme guide", "योजना मार्गदर्शिका"), desc: b("Central schemes with documents, how to apply and official links.", "केंद्रीय योजनाएँ, दस्तावेज़, आवेदन का तरीका और आधिकारिक लिंक।"), needs: () => null },
];
export const NEEDS_LABEL: Record<string, Bi> = {
  farm: b("Save your farm profile first.", "पहले अपनी खेत प्रोफ़ाइल सहेजें।"), soil: b("Save a soil report first.", "पहले मिट्टी रिपोर्ट सहेजें।"), crop: b("Add a crop to your farm profile first.", "पहले खेत प्रोफ़ाइल में फसल जोड़ें।"),
  weather: b("Load a forecast on the Weather page first.", "पहले मौसम पेज पर पूर्वानुमान लोड करें।"), market: b("Load prices on the Market page first.", "पहले बाज़ार पेज पर भाव लोड करें।"), calendar: b("Add a crop calendar first.", "पहले फसल कैलेंडर जोड़ें।"), economics: b("Add a scenario on the Economics page first.", "पहले अर्थशास्त्र पेज पर परिदृश्य जोड़ें।"),
};
const LIMITS = b("KrishiMitra gives general guidance from public references and your own inputs. It is not a substitute for advice from your local agriculture officer or KVK.", "कृषिमित्र सार्वजनिक संदर्भों और आपके अपने इनपुट से सामान्य मार्गदर्शन देता है। यह आपके स्थानीय कृषि अधिकारी या KVK की सलाह का विकल्प नहीं है।");
const cropName = (id: string, L: Lang) => CROPS.find((c) => c.id === id)?.name[L] ?? id;

export async function buildReport(id: string, s: State, L: Lang, opts: { season?: Season } = {}): Promise<{ bytes: Uint8Array; filename: string }> {
  const def = REPORTS.find((r) => r.id === id)!;
  const tr = (en: string, hi: string) => (L === "hi" ? hi : en);
  const now = new Date();
  const r = await Report.create(await loadFonts(), def.title[L], `KrishiMitra · ${tr("General guidance, not official advice", "सामान्य मार्गदर्शन, आधिकारिक सलाह नहीं")}`);
  r.header(def.title[L], tr("Smarter Farming. Better Decisions. Stronger Futures.", "स्मार्ट खेती। बेहतर फ़ैसले। मज़बूत भविष्य।"), `${tr("Created", "बनाया गया")} ${now.toLocaleString(L === "hi" ? "hi-IN" : "en-IN")}${s.farm?.name ? ` · ${s.farm.name}` : ""}`);
  const sources: string[] = [];

  if (id === "farm" && s.farm) {
    const f = s.farm, a = areaInAll(f.area);
    r.h2(tr("Farm details", "खेत का ब्योरा"));
    r.kv([[tr("Name", "नाम"), f.name || "—"], [tr("State", "राज्य"), f.state || "—"], [tr("District", "ज़िला"), f.district || "—"], [tr("Location", "जगह"), f.lat != null && f.lon != null ? `${f.lat.toFixed(4)}, ${f.lon.toFixed(4)}` : "—"],
      [tr("Area", "क्षेत्रफल"), `${fmt(a.acre)} ${tr("acre", "एकड़")} = ${fmt(a.hectare, 3)} ${tr("hectare", "हेक्टेयर")} = ${fmt(a.m2, 0)} m²`], [tr("Soil type", "मिट्टी का प्रकार"), SOIL_TYPES.find((x) => x.id === f.soilType)?.label[L] ?? f.soilType], [tr("Water", "पानी"), f.water], [tr("Crops", "फसलें"), f.crops.map((c) => cropName(c, L)).join(", ") || "—"]]);
    if (f.plots.length) { r.h2(tr("Plots", "प्लॉट")); r.table([tr("Plot", "प्लॉट"), tr("Area (acre)", "क्षेत्रफल (एकड़)"), tr("Crop", "फसल")], f.plots.map((p) => [p.name, fmt(areaInAll(p.area).acre), p.cropId ? cropName(p.cropId, L) : "—"]), [200, 150, 97]); }
  }
  if (id === "soil" && s.soil) {
    const a = analyzeSoil(s.soil.values, s.farm?.crops.map((c) => CROPS.find((x) => x.id === c)!).filter(Boolean) ?? []);
    r.text(`${tr("Saved", "सहेजा गया")} ${new Date(s.soil.savedAt).toLocaleDateString(L === "hi" ? "hi-IN" : "en-IN")}`, { size: 9, color: "muted" });
    r.notice(a.notice[L]); r.text(a.summary[L], { gap: 6 });
    r.h2(tr("Results", "नतीजे"));
    r.table([tr("Test", "जाँच"), tr("Value", "मान"), tr("Level", "स्तर"), tr("What it means", "इसका मतलब")], a.results.map((x) => [x.name[L], `${fmt(x.value)} ${x.unit}`, LEVEL_LABEL[x.level][L], x.meaning[L]]), [105, 80, 80, 232]);
    if (a.missing.length) { r.h2(tr("Not entered (not treated as zero)", "दर्ज नहीं (शून्य नहीं माना गया)")); r.text(a.missing.map((m) => m.name[L]).join(", ")); }
    if (a.cropNotes.length) { r.h2(tr("Notes for your crops", "आपकी फसलों के लिए टिप्पणी")); r.bullets(a.cropNotes.map((n) => n.text[L])); }
    r.h2(tr("Range sources", "सीमा के स्रोत")); r.bullets([...new Set(a.results.map((x) => `${x.name[L]}: ${x.rangeSource[L]}. ${x.method[L]}`))]);
  }
  if (id === "crops" && s.farm) {
    const season = opts.season ?? "rabi"; const ph = s.soil?.values.ph?.value ?? null; const ec = s.soil?.values.ec?.value ?? null;
    const a = advise({ season, state: s.farm.state || null, soilType: (s.farm.soilType || "unknown") as SoilType, ph, ecDsm: ec, water: s.farm.water });
    r.kv([[tr("Season", "मौसम"), SEASONS.find((x) => x.id === season)!.label[L]], [tr("State", "राज्य"), s.farm.state || "—"], [tr("Soil type", "मिट्टी"), s.farm.soilType], [tr("Water", "पानी"), s.farm.water]]);
    r.notice(a.label[L]); r.text(a.tierNote[L], { size: 9, color: "muted", gap: 6 });
    if (a.missing.length) r.bullets(a.missing.map((m) => m[L]));
    r.h2(tr("Crops", "फसलें"));
    r.table([tr("Crop", "फसल"), tr("Suitability", "उपयुक्तता"), tr("Why", "कारण")], a.results.map((x) => [x.crop.name[L], SUITABILITY_LABEL[x.suitability][L], [...x.reasons, ...x.cautions].map((t) => t[L]).join(" ")]), [90, 120, 237]);
  }
  if (id === "irrigation" && s.farm && s.weather && s.weather.meanEt0 !== null) {
    const crop = s.farm.crops[0];
    const res = calculateIrrigation({ cropId: crop, stage: "mid", soilType: (s.farm.soilType || "unknown") as SoilType, area: s.farm.area, method: "surface", et0MmPerDay: s.weather.meanEt0, et0Source: "forecast", periodDays: s.weather.days, rainfallMm: s.weather.rainMm });
    r.notice(res.label[L]);
    r.kv([[tr("Crop", "फसल"), cropName(crop, L)], [tr("Stage assumed", "मानी गई अवस्था"), tr("Mid-season", "मध्य अवस्था")], [tr("Method assumed", "मानी गई विधि"), tr("Surface (flood) irrigation", "सतही (बाढ़) सिंचाई")], [tr("Forecast", "पूर्वानुमान"), `${s.weather.source}, ${new Date(s.weather.fetchedAt).toLocaleString(L === "hi" ? "hi-IN" : "en-IN")}`],
      [tr("Period", "अवधि"), `${s.weather.days} ${tr("days", "दिन")}`], [tr("Crop water use", "फसल का पानी उपयोग"), `${res.etcMmPerDay} mm/${tr("day", "दिन")} (Kc ${res.kc})`], [tr("Useful rain", "उपयोगी बारिश"), `${res.effectiveRainMm} mm`], [tr("Irrigation to apply", "देने के लिए सिंचाई"), `${res.grossIrrigationMm} mm ≈ ${fmt(res.volumeM3, 1)} m³`]]);
    r.bars(tr("Water balance (mm)", "पानी का हिसाब (मिमी)"), [{ label: tr("Crop need", "फसल की ज़रूरत"), value: res.etcPeriodMm }, { label: tr("Useful rain", "उपयोगी बारिश"), value: res.effectiveRainMm }, { label: tr("To irrigate", "सिंचाई करें"), value: res.grossIrrigationMm }], "mm");
    r.h2(tr("Assumptions", "मान्यताएँ")); r.bullets(res.assumptions.map((x) => x[L]));
    sources.push(s.weather.source);
  }
  if (id === "weather" && s.weather) {
    r.kv([[tr("Place", "जगह"), s.weather.place ?? "—"], [tr("Source", "स्रोत")], [tr("Fetched", "लाया गया"), new Date(s.weather.fetchedAt).toLocaleString(L === "hi" ? "hi-IN" : "en-IN")]].map((x) => [x[0], x[1] ?? s.weather!.source] as [string, string]));
    r.h2(tr("Summary", "सार")); r.text(s.weather.summary);
    r.notice(tr("Weather changes. This is a snapshot from the time shown. Official warnings: IMD (mausam.imd.gov.in).", "मौसम बदलता है। यह दिखाए गए समय का स्नैपशॉट है। आधिकारिक चेतावनी: IMD (mausam.imd.gov.in)।"));
    sources.push(s.weather.source);
  }
  if (id === "market" && s.market) {
    r.kv([[tr("Source", "स्रोत"), s.market.source], [tr("Fetched", "लाया गया"), new Date(s.market.fetchedAt).toLocaleString(L === "hi" ? "hi-IN" : "en-IN")]]);
    r.h2(tr("Summary", "सार")); r.text(s.market.summary); r.notice(MARKET_NOTE[L]);
    if (s.imported?.prices.length) {
      const rows = s.imported.prices.slice(0, 40); r.h2(tr("Imported prices (first rows)", "आयात किए भाव (शुरुआती पंक्तियाँ)"));
      r.table([tr("Date", "तारीख़"), tr("Commodity", "जिंस"), tr("Market", "मंडी"), "Min ₹", "Max ₹", "Modal ₹"], rows.map((p) => [p.date, p.commodity, `${p.market}, ${p.district}`, String(p.minPrice), String(p.maxPrice), String(p.modalPrice)]), [62, 80, 145, 50, 50, 60]);
    }
    sources.push(s.market.source);
  }
  if (id === "calendar") {
    for (const e of s.calendars) {
      let plan; try { plan = generateCalendar(e.cropId, e.sowingDate, e.durationDays); } catch { continue; }
      r.h2(`${plan.cropName[L]}: ${tr("sown", "बुवाई")} ${plan.sowingDate}, ${tr("harvest about", "कटाई लगभग")} ${plan.harvestDate}`);
      r.text(plan.label[L], { size: 9, color: "muted" });
      r.table([tr("Date", "तारीख़"), tr("Task", "काम"), tr("Done", "पूरा")], plan.tasks.map((t) => [t.date, t.title[L] + (t.note ? ` (${t.note[L]})` : ""), e.done.includes(t.id) ? tr("Yes", "हाँ") : "—"]), [70, 327, 50]);
    }
  }
  if (id === "economics") {
    const rs = s.scenarios.flatMap((sc) => { try { return [calculateEconomics(sc)]; } catch { return []; } });
    r.table([tr("Scenario", "परिदृश्य"), tr("Cost ₹", "लागत ₹"), tr("Revenue ₹", "आय ₹"), tr("Net ₹", "शुद्ध ₹"), tr("Break-even ₹/q", "बराबरी ₹/क्वि")], rs.map((x) => [x.name, fmt(x.totalCost, 0), fmt(x.grossRevenue, 0), fmt(x.netRevenue, 0), fmt(x.breakEvenPricePerQuintal, 0)]), [147, 75, 75, 75, 75]);
    r.bars(tr("Cost, revenue and net (₹)", "लागत, आय और शुद्ध (₹)"), rs.flatMap((x) => [{ label: `${x.name} ${tr("cost", "लागत")}`, value: x.totalCost }, { label: `${x.name} ${tr("revenue", "आय")}`, value: x.grossRevenue }]), "₹");
    for (const x of rs) { r.h2(x.name); r.table([tr("Cost", "लागत"), "₹", "%"], x.costBreakdown.map((c) => [COST_LABEL[c.key][L], fmt(c.amount, 0), String(Math.round(c.share * 100))]), [250, 120, 77]); r.text(x.label[L], { size: 9, color: "muted" }); }
  }
  if (id === "schemes") {
    r.notice(SCHEME_DATA_NOTE[L]); r.notice(ELIGIBILITY_DISCLAIMER[L]);
    for (const sc of SCHEMES) {
      r.h2(sc.name[L]); r.text(sc.summary[L]); r.text(`${tr("Benefit", "लाभ")}: ${sc.benefit[L]}`, { bold: true });
      r.text(tr("Who can apply", "कौन आवेदन कर सकता है"), { bold: true, gap: 0 }); r.bullets(sc.eligibilityText.map((x) => x[L]));
      r.text(tr("Documents usually needed", "आमतौर पर चाहिए दस्तावेज़"), { bold: true, gap: 0 }); r.bullets(sc.documents.map((x) => x[L]));
      r.text(tr("How to apply", "आवेदन कैसे करें"), { bold: true, gap: 0 }); r.bullets(sc.howToApply.map((x) => x[L]));
      sc.officialLinks.forEach((l) => sources.push(`${l.label[L]}: ${l.url}`));
    }
  }
  r.h2(tr("Limitations", "सीमाएँ")); r.text(LIMITS[L]);
  r.sources([...new Set(sources)]);
  const date = now.toISOString().slice(0, 10);
  return { bytes: await r.save(), filename: `krishimitra-${id}-${date}.pdf` };
}

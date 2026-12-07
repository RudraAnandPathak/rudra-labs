const EXCLUDE = new Set(["AC", "CP", "DG", "EA", "EU", "IC", "TA", "UN", "QO", "XA", "XB", "ZZ", "BV", "HM", "GS", "TF", "UM", "AQ", "AN"]);
let cached: { code: string; name: string }[] | null = null;
/** ISO 3166 regions as names, from the browser's own locale data (nothing hard-coded or invented). */
export function allCountries(): { code: string; name: string }[] {
  if (cached) return cached;
  const dn = new Intl.DisplayNames(["en"], { type: "region" }); const out: { code: string; name: string }[] = [];
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b); if (EXCLUDE.has(code)) continue;
    let name: string | undefined; try { name = dn.of(code); } catch { continue; }
    if (name && name !== code && !/unknown/i.test(name)) out.push({ code, name });
  }
  cached = out.sort((x, y) => x.name.localeCompare(y.name)); return cached;
}
export const countryName = (code: string) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code; } catch { return code; } };

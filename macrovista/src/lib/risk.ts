import { useMemo } from 'react';
import { allTables, assessCountry, makeCtx, type RiskInput } from '../../shared/risk';
import { useCountries, useMeta, useSeriesMany } from './data';
import { useTradeConcentration, useTradeSummary } from './trade';

export const RISK_SERIES = ['debt', 'cab', 'extdebt', 'tradebal', 'imports', 'inflation', 'realrate', 'fdi', 'growth'];

/** Everything the risk calculations need, from the same snapshot files the other pages use. Trade files are optional: without them the trade-based indicators are reported missing. */
export function useRiskModel() {
  const countries = useCountries(); const meta = useMeta(); const series = useSeriesMany(RISK_SERIES);
  const summary = useTradeSummary(); const conc = useTradeConcentration();
  const ready = !!(countries.data && series.data && (summary.data || summary.error) && (conc.data || conc.error));
  const model = useMemo(() => {
    if (!ready || !countries.data || !series.data) return null;
    const input: RiskInput = { series: series.data, countries: new Set(countries.data.filter((c) => !c.aggregate).map((c) => c.iso3)), summary: summary.data?.rows, conc: conc.data?.rows };
    const ctx = makeCtx(input); const tables = allTables(ctx);
    return { input, ctx, tables, assess: (iso: string) => assessCountry(iso, ctx, tables) };
  }, [ready, countries.data, series.data, summary.data, conc.data]);
  return { model, countries, meta, error: countries.error ?? series.error, tradeMissing: !!(summary.error || conc.error) };
}

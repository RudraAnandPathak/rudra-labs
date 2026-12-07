import { Link } from 'react-router-dom';
import { CAVEAT, type Insight } from '../../shared/insights';

/** Rule-based insights. Each card shows the rule's evidence: observations, comparison period, size of change and source. */
export function InsightCards({ insights, showCountry = false, empty }: { insights: Insight[]; showCountry?: boolean; empty?: string }) {
  if (!insights.length) return <p className="text-sm text-muted">{empty ?? 'No change in the data met the thresholds.'}</p>;
  return (
    <div>
      <ul className="grid gap-3 md:grid-cols-2">
        {insights.map((i) => (
          <li key={i.id} className="rounded border border-rule bg-panel/70 p-3 text-sm">
            <p className="font-semibold">{showCountry && <><Link className="text-cobalt-deep underline underline-offset-2" to={`/country/${i.iso3}`}>{i.country}</Link>: </>}{i.indicator}</p>
            <p className="mt-1 leading-5">{i.explanation}</p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-muted">
              <dt>Compared</dt><dd>{i.comparisonPeriod}</dd>
              <dt>Size</dt><dd>{i.magnitude.text}</dd>
              <dt>Observations</dt><dd>{i.observations.map((o) => `${o.label}: ${Number(o.value.toFixed(2))} ${o.unit} (${o.year})`).join('; ')}</dd>
              <dt>Source</dt><dd>{i.source}</dd>
            </dl>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">{CAVEAT} Thresholds are fixed and listed in the methodology.</p>
    </div>
  );
}

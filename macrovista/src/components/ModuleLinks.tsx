import { Link } from 'react-router-dom';

/** Links that carry the current country into the other modules, so nothing has to be selected again. */
export function ModuleLinks({ iso, name, skip }: { iso: string; name: string; skip?: string }) {
  const topic = encodeURIComponent(JSON.stringify({ type: 'country', iso3: iso }));
  const L: [string, string, string][] = [
    ['explorer', `/explorer?c=${iso}`, 'Economy explorer'], ['country', `/country/${iso}`, 'Country profile'], ['trade', `/trade?c=${iso}`, 'Trade'], ['risk', `/risk?c=${iso}`, 'Risk monitor'],
    ['scenarios', `/scenarios?c=${iso}`, 'Scenarios'], ['compare', `/compare?c=${iso}`, 'Compare'], ['analyst', `/analyst?topic=${topic}`, 'Ask the analyst'], ['reports', `/reports?type=country&countries=${iso}`, 'Build a report'],
  ];
  return (
    <nav aria-label={`More about ${name}`} className="noprint flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className="text-muted">{name} in:</span>
      {L.filter(([k]) => k !== skip).map(([k, to, label]) => <Link key={k} to={to} className="text-cobalt-deep underline-offset-2 hover:underline">{label}</Link>)}
    </nav>
  );
}

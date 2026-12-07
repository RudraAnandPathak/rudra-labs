import { Link } from 'react-router-dom';
import type { Cve } from '../lib/types';
import { fmtDate } from '../lib/format';
import { severityOf } from '../lib/vulnData';
import { KevBadge, SeverityBadge } from './Badges';
import { clipText } from '../lib/text';

export default function CveRow({ c }: { c: Cve }) {
  const sev = severityOf(c);
  const prod = c.affected[0];
  return (
    <li className="rounded-lg border border-ink-line bg-ink-900/60 p-3.5 transition hover:border-cy/40">
      <div className="flex flex-wrap items-center gap-2">
        <Link to={`/vulns/${c.id}`} className="font-mono text-[15px] font-medium text-cy-soft hover:underline">{c.id}</Link>
        {c.cvss ? <SeverityBadge severity={sev} score={c.cvss.score} /> : <SeverityBadge severity="NONE" />}
        {c.kev && <KevBadge ransomware={c.kev.ransomware} />}
        {c.epss && <span className="chip border-ink-line bg-ink-900 text-soft" title="Modelled probability of exploitation in the next 30 days (FIRST EPSS)">EPSS {(c.epss.score * 100).toFixed(c.epss.score < 0.01 ? 2 : 1)}%</span>}
        {c.nickname && <span className="text-sm font-medium text-white">{c.nickname}</span>}
        {c.origin === 'live' && <span className="chip border-grn/40 text-grn">live from NVD</span>}
      </div>
      <p className="mt-2 text-sm leading-6 text-soft">{clipText(c.description, 240)}</p>
      <p className="mt-2 font-mono text-[11.5px] text-ink-mute">
        {c.published ? `Published ${fmtDate(c.published)}` : 'Publication date not in this snapshot'}
        {c.modified && c.modified !== c.published && ` · modified ${fmtDate(c.modified)}`}
        {prod && ` · ${prod.vendor} ${prod.product}`}
        {c.affected.length > 1 && ` +${c.affected.length - 1}`}
      </p>
    </li>
  );
}

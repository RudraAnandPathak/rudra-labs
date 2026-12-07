/** Reading CVSS. A score is a severity rating of the flaw itself, not the risk to any one organisation. */

export type Band = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'NONE';

export function bandOf(score: number | null | undefined): Band {
  if (score == null) return 'NONE';
  if (score >= 9) return 'CRITICAL';
  if (score >= 7) return 'HIGH';
  if (score >= 4) return 'MEDIUM';
  if (score > 0) return 'LOW';
  return 'NONE';
}
export const BAND_ORDER: Record<string, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1, NONE: 0 };

export interface Metric { key: string; name: string; value: string; plain: string }

const V3: Record<string, { name: string; values: Record<string, string> }> = {
  AV: { name: 'Attack vector', values: { N: 'Network|can be attacked remotely over a network', A: 'Adjacent|needs to be on the same network segment', L: 'Local|needs local access to the machine', P: 'Physical|needs physical access to the device' } },
  AC: { name: 'Attack complexity', values: { L: 'Low|no special conditions are needed', H: 'High|needs conditions outside the attacker\'s control' } },
  PR: { name: 'Privileges required', values: { N: 'None|no account is needed', L: 'Low|an ordinary account is needed', H: 'High|an administrator-level account is needed' } },
  UI: { name: 'User interaction', values: { N: 'None|no one has to click or open anything', R: 'Required|a user has to do something, such as open a file' } },
  S: { name: 'Scope', values: { U: 'Unchanged|impact stays within the vulnerable component', C: 'Changed|impact can reach beyond the vulnerable component' } },
  C: { name: 'Confidentiality impact', values: { N: 'None|no data is exposed', L: 'Low|some data is exposed', H: 'High|most or all data is exposed' } },
  I: { name: 'Integrity impact', values: { N: 'None|nothing can be altered', L: 'Low|some data can be altered', H: 'High|data can be altered freely' } },
  A: { name: 'Availability impact', values: { N: 'None|no loss of service', L: 'Low|service is partly degraded', H: 'High|service can be shut down' } },
};
const V4: Record<string, { name: string; values: Record<string, string> }> = {
  AV: V3.AV, AC: V3.AC,
  AT: { name: 'Attack requirements', values: { N: 'None|no deployment conditions are needed', P: 'Present|certain conditions of the target must exist' } },
  PR: V3.PR, UI: { name: 'User interaction', values: { N: 'None|no one has to do anything', P: 'Passive|a user acts without knowing it matters', A: 'Active|a user has to take a deliberate step' } },
  VC: { name: 'Confidentiality (vulnerable system)', values: V3.C.values }, VI: { name: 'Integrity (vulnerable system)', values: V3.I.values }, VA: { name: 'Availability (vulnerable system)', values: V3.A.values },
  SC: { name: 'Confidentiality (other systems)', values: V3.C.values }, SI: { name: 'Integrity (other systems)', values: V3.I.values }, SA: { name: 'Availability (other systems)', values: V3.A.values },
};
const V2: Record<string, { name: string; values: Record<string, string> }> = {
  AV: { name: 'Access vector', values: { N: 'Network|remote over a network', A: 'Adjacent network|same network segment', L: 'Local|local access' } },
  AC: { name: 'Access complexity', values: { L: 'Low|easy', M: 'Medium|some conditions', H: 'High|specialised conditions' } },
  Au: { name: 'Authentication', values: { N: 'None|no login', S: 'Single|one login', M: 'Multiple|several logins' } },
  C: { name: 'Confidentiality impact', values: { N: 'None|none', P: 'Partial|some data', C: 'Complete|all data' } },
  I: { name: 'Integrity impact', values: { N: 'None|none', P: 'Partial|some changes', C: 'Complete|any change' } },
  A: { name: 'Availability impact', values: { N: 'None|none', P: 'Partial|reduced', C: 'Complete|total loss' } },
};

export function parseVector(vector: string | null | undefined): { version: string; metrics: Metric[] } | null {
  if (!vector) return null;
  const parts = vector.split('/');
  let version = '2.0';
  let table = V2;
  if (parts[0].startsWith('CVSS:')) {
    version = parts[0].slice(5);
    table = version.startsWith('4') ? V4 : V3;
    parts.shift();
  }
  const metrics: Metric[] = [];
  for (const p of parts) {
    const [k, v] = p.split(':');
    const def = table[k];
    if (!def) continue;
    const val = def.values[v];
    if (!val) continue;
    const [label, plain] = val.split('|');
    metrics.push({ key: k, name: def.name, value: label, plain });
  }
  return metrics.length ? { version, metrics } : null;
}

/** One plain-English sentence built only from the decoded vector. Returns null when the vector cannot be read. */
export function plainSummary(vector: string | null | undefined): string | null {
  const p = parseVector(vector);
  if (!p) return null;
  const get = (k: string) => p.metrics.find((m) => m.key === k)?.value;
  const av = get('AV');
  const where =
    av === 'Network' ? 'from anywhere on a network, including the internet when the system is exposed' :
    av === 'Adjacent' || av === 'Adjacent network' ? 'from the same network segment' :
    av === 'Local' ? 'by someone who already has local access' :
    av === 'Physical' ? 'by someone with physical access to the device' : 'in a way the vector describes';
  const priv = get('PR') ?? get('Au');
  const login = priv === 'None' ? 'without needing to log in' : priv === 'Low' || priv === 'Single' ? 'with an ordinary account' : priv ? 'with a privileged account' : '';
  const ui = get('UI');
  const click = ui === 'None' ? 'and without anyone having to click or open anything' : ui ? 'but it needs a user to do something such as open a file or visit a page' : '';
  const hi = ['C', 'VC'].some((k) => ['High', 'Complete'].includes(get(k) ?? ''));
  const hiI = ['I', 'VI'].some((k) => ['High', 'Complete'].includes(get(k) ?? ''));
  const hiA = ['A', 'VA'].some((k) => ['High', 'Complete'].includes(get(k) ?? ''));
  const impacts = [hi && 'expose data', hiI && 'change data', hiA && 'disrupt the service'].filter(Boolean) as string[];
  const tail = impacts.length ? ` The worst case in the rating is that it could ${impacts.length === 3 ? 'expose data, change data and disrupt the service' : impacts.join(' and ')}.` : ' The rating shows limited impact on data and service.';
  return `It can be exploited ${where}${login ? ', ' + login : ''}${click ? ', ' + click : ''}.${tail}`;
}

export const BAND_TEXT: Record<Band, string> = {
  CRITICAL: 'Critical (9.0 to 10.0)', HIGH: 'High (7.0 to 8.9)', MEDIUM: 'Medium (4.0 to 6.9)', LOW: 'Low (0.1 to 3.9)', NONE: 'Not scored',
};

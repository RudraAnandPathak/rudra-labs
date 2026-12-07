import { Link } from 'react-router-dom';
import type { Confidence, Verification } from '../lib/types';
import { BAND_TEXT, type Band } from '../lib/cvss';

const SEV: Record<string, string> = {
  CRITICAL: 'border-rd/60 bg-rd/15 text-rd-soft', HIGH: 'border-amber/60 bg-amber/10 text-amber', MEDIUM: 'border-bl/50 bg-bl/10 text-bl-soft',
  LOW: 'border-grn/40 bg-grn/10 text-grn', NONE: 'border-ink-line bg-ink-800 text-ink-mute', UNRATED: 'border-ink-line bg-ink-800 text-ink-mute',
};

export function SeverityBadge({ severity, score }: { severity: string | null | undefined; score?: number | null }) {
  const s = (severity ?? 'NONE').toUpperCase();
  const label = s === 'NONE' ? 'Not scored' : s[0] + s.slice(1).toLowerCase();
  return (
    <span className={`chip ${SEV[s] ?? SEV.NONE}`} title={BAND_TEXT[s as Band] ?? ''}>
      {score != null && <span className="font-semibold">{score.toFixed(1)}</span>}
      {label}
    </span>
  );
}

const VER: Record<Verification, { cls: string; label: string }> = {
  OFFICIAL: { cls: 'border-cy/50 bg-cy/10 text-cy-soft', label: 'Official' },
  REPORTED: { cls: 'border-amber/50 bg-amber/10 text-amber', label: 'Reporting' },
  COMMUNITY: { cls: 'border-bl/50 bg-bl/10 text-bl-soft', label: 'Community' },
  EDITORIAL: { cls: 'border-vio/50 bg-vio/10 text-vio', label: 'Editorial' },
  EDUCATIONAL: { cls: 'border-grn/50 bg-grn/10 text-grn', label: 'Educational' },
};
const VER_HELP: Record<Verification, string> = {
  OFFICIAL: 'Published by the organisation responsible for the information.',
  REPORTED: 'Journalism or commentary. Not a confirmation by the vendor or an authority.',
  COMMUNITY: 'Community-maintained dataset. Not confirmed by the affected organisation.',
  EDITORIAL: 'Selected or summarised by CYBERWATCH, with the cited source it rests on.',
  EDUCATIONAL: 'Fictional or simulated, written for teaching.',
};
export function VerificationBadge({ v }: { v: Verification }) {
  return <span className={`chip ${VER[v].cls}`} title={VER_HELP[v]}>{VER[v].label}</span>;
}

const CONF: Record<Confidence, string> = {
  HIGH: 'border-grn/40 text-grn', MEDIUM: 'border-amber/40 text-amber', LOW: 'border-rd/40 text-rd-soft',
};
export function ConfidenceBadge({ c }: { c: Confidence }) {
  return <span className={`chip bg-transparent ${CONF[c]}`} title="Confidence classification">{c[0] + c.slice(1).toLowerCase()} confidence</span>;
}

export function KevBadge({ ransomware }: { ransomware?: boolean }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      <span className="chip border-rd/60 bg-rd/15 text-rd-soft" title="CISA has evidence this vulnerability has been exploited in the wild.">Exploited · CISA KEV</span>
      {ransomware && <span className="chip border-rd/60 bg-rd/10 text-rd-soft" title="CISA marks use in ransomware campaigns as known.">Ransomware use</span>}
    </span>
  );
}

export function CveChip({ id }: { id: string }) {
  return <Link to={`/vulns/${id.toUpperCase()}`} className="chip border-ink-line bg-ink-900 text-cy-soft hover:border-cy/60">{id.toUpperCase()}</Link>;
}

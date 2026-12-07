import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function Page({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (<main id="main" className="page"><h1>{title}</h1>{lead && <p className="lead">{lead}</p>}{children}</main>);
}
export function Loading({ error }: { error?: string | null }) {
  return <p className={error ? 'error' : 'muted'} role="status">{error ? `Could not load data: ${error}` : 'Loading…'}</p>;
}
export function Source({ children }: { children: ReactNode }) { return <p className="source">Source: {children}</p>; }
export function Notice({ kind = 'info', children }: { kind?: 'info' | 'warn'; children: ReactNode }) {
  return <div className={`notice ${kind}`} role={kind === 'warn' ? 'alert' : undefined}>{children}</div>;
}
export function ArtLink({ no, children }: { no: string; children?: ReactNode }) {
  return <Link to={`/constitution/article/${no}`}>{children ?? `Article ${no}`}</Link>;
}
export function Badge({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'warn' | 'good' }) { return <span className={`badge ${tone}`}>{children}</span>; }
export const NOT_LEGAL_ADVICE = 'General information only. Not legal advice. Check an official source or speak to a qualified lawyer before acting.';

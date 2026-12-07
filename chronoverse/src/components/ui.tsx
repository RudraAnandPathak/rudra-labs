import type { ReactNode } from 'react';
import { Landmark, User, Swords, Castle, MapPin, Hourglass, ScrollText, Shovel, ExternalLink, Info, AlertTriangle, Loader2, BookOpen } from 'lucide-react';
import type { Confidence, DateRange, EntityType, Interpretation } from '../content/types';
import type { EntityRef } from '../content';
import { fmtRange, isApprox } from '../lib/dates';
import { resolveSource } from '../lib/sources';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export const TYPE_ICON: Record<EntityType, typeof Landmark> = { civ: Landmark, person: User, event: Swords, monument: Castle, place: MapPin, period: Hourglass, document: ScrollText, discovery: Shovel };

export function DateText({ r, className }: { r: DateRange; className?: string }) {
  const approx = isApprox(r);
  return (
    <span className={cx('tabular', approx && 'approx', className)} title={approx ? `Approximate date${r.debated ? ` — ${r.debated}` : ''}` : r.debated ?? 'Well-established date'}>
      {fmtRange(r)}
    </span>
  );
}

const CONF: Record<Confidence, [string, string]> = {
  established: ['Established', 'border-ok/50 text-ok'],
  probable: ['Probable', 'border-gold/50 text-gold'],
  debated: ['Debated', 'border-amber/60 text-amber'],
  uncertain: ['Uncertain', 'border-rust/60 text-rust'],
};
export function ConfidenceBadge({ c, light }: { c?: Confidence; light?: boolean }) {
  if (!c) return null;
  const [label, cls] = CONF[c];
  return <span className={cx('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium', light ? 'border-sepia/40 text-sepia' : cls)} title="Confidence in the record's key claims">{label}</span>;
}

export function Tag({ children, light, gold }: { children: ReactNode; light?: boolean; gold?: boolean }) {
  return <span className={cx('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium', gold ? 'border-gold/50 text-gold' : light ? 'border-sepia/30 text-sepia' : 'border-rule2 text-mist')}>{children}</span>;
}

export function ReviewNote({ updated, light }: { updated: string; light?: boolean }) {
  return (
    <p className={cx('flex items-start gap-2 text-[12px]', light ? 'text-sepia/80' : 'text-fog')}>
      <Info size={14} className="mt-0.5 shrink-0" />
      <span>Editorial draft compiled from the sources below; not yet reviewed by a subject expert. Last updated {updated}. Please verify important facts against the cited sources.</span>
    </p>
  );
}

const SRC_LABEL = { primary: 'Primary sources', secondary: 'Scholarship & institutions', heritage: 'Heritage listings', tertiary: 'Reference works' } as const;
export function Sources({ keys, light }: { keys: string[]; light?: boolean }) {
  const rs = keys.map(resolveSource);
  const groups = (['primary', 'secondary', 'heritage', 'tertiary'] as const).map((t) => [t, rs.filter((r) => r.type === t)] as const).filter(([, xs]) => xs.length);
  return (
    <div className="space-y-3">
      {groups.map(([t, xs]) => (
        <div key={t}>
          <p className={cx('mb-1 text-[11px] font-semibold uppercase tracking-wide', light ? 'text-bronze' : 'text-gold')}>{SRC_LABEL[t]}</p>
          <ul className="space-y-1">
            {xs.map((s, i) => (
              <li key={i} className="text-[14px] leading-snug">
                {s.url ? <a href={s.url} target="_blank" rel="noreferrer" className={cx('underline decoration-1 underline-offset-2', light ? 'decoration-bronze/50 hover:text-bronze' : 'decoration-gold/40 hover:text-gold')}>{s.label}</a> : <span className="italic">{s.label}</span>}
                <span className={light ? 'text-sepia/80' : 'text-fog'}> — {s.publisher}</span>
                {s.url && <ExternalLink size={11} className="ml-1 inline opacity-60" />}
                {s.note && <span className={cx('block text-[12px]', light ? 'text-sepia/70' : 'text-fog')}>{s.note}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function RelatedLinks({ items, light, title = 'Related' }: { items: EntityRef[]; light?: boolean; title?: string }) {
  if (!items.length) return null;
  return (
    <div>
      <p className={cx('mb-2 text-[11px] font-semibold uppercase tracking-wide', light ? 'text-bronze' : 'text-gold')}>{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((r) => { const I = TYPE_ICON[r.type]; return (
          <a key={`${r.type}:${r.id}`} href={r.href} className={cx('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[13px] transition-colors', light ? 'border-sepia/25 bg-ivory/60 hover:border-bronze hover:text-bronze' : 'border-rule2 bg-deep hover:border-gold hover:text-gold')}>
            <I size={13} className="opacity-70" />{r.title}
          </a>
        ); })}
      </div>
    </div>
  );
}

export function Interpretations({ items, light }: { items?: Interpretation[]; light?: boolean }) {
  if (!items?.length) return null;
  return (
    <section className={cx('rounded-xl border p-5', light ? 'border-bronze/30 bg-ivory/50' : 'border-rule2 bg-deep/60')}>
      <h3 className={cx('display mb-3 flex items-center gap-2 text-[22px] font-semibold', light ? 'text-sepia' : 'text-gold2')}><BookOpen size={18} />Where historians differ</h3>
      <div className="space-y-4">
        {items.map((it) => (
          <div key={it.topic}>
            <p className="font-semibold">{it.topic}</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-[15px]">{it.views.map((v) => <li key={v}>{v}</li>)}</ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export function PageHeader({ kicker, title, children, actions }: { kicker?: string; title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="night-grain border-b border-rule px-5 pb-8 pt-10 md:px-10">
      <div className="mx-auto max-w-[1240px]">
        {kicker && <p className="text-[13px] font-medium text-gold">{kicker}</p>}
        <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
          <h1 className="display text-[clamp(34px,5vw,52px)] font-semibold leading-[1.05] [text-wrap:balance]">{title}</h1>
          {actions}
        </div>
        {children && <div className="mt-3 max-w-[70ch] text-[16px] text-mist">{children}</div>}
      </div>
    </header>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-rule2 px-6 py-10 text-center">
      <p className="display text-[22px] font-semibold text-gold2">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-[14px] text-mist">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const Loading = ({ label = 'Loading…' }: { label?: string }) => <p className="flex items-center gap-2 text-[14px] text-mist" role="status"><Loader2 size={16} className="animate-spin" />{label}</p>;
export const ErrorNote = ({ children }: { children: ReactNode }) => <p className="flex items-start gap-2 rounded-lg border border-rust/40 bg-rust/10 px-3 py-2 text-[14px] text-parch" role="alert"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-rust" />{children}</p>;

export function Btn({ children, onClick, href, variant = 'outline', className, type = 'button', disabled }: { children: ReactNode; onClick?: () => void; href?: string; variant?: 'gold' | 'outline' | 'ghost'; className?: string; type?: 'button' | 'submit'; disabled?: boolean }) {
  const cls = cx('inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-[14px] font-medium transition-colors disabled:opacity-40',
    variant === 'gold' && 'bg-gold text-night hover:bg-gold2', variant === 'outline' && 'border border-gold/50 text-gold2 hover:border-gold hover:bg-gold/10', variant === 'ghost' && 'text-mist hover:text-ivory', className);
  return href ? <a href={href} className={cls}>{children}</a> : <button type={type} onClick={onClick} className={cls} disabled={disabled}>{children}</button>;
}

export const selectCls = 'h-10 rounded-full border border-rule2 bg-deep px-3.5 text-[14px] text-ivory focus:border-gold focus:outline-none';
export const inputCls = 'h-10 w-full rounded-full border border-rule2 bg-deep px-4 text-[15px] text-ivory placeholder:text-fog focus:border-gold focus:outline-none';

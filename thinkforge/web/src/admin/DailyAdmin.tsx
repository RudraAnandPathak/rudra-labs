import { useState } from 'react';
import { Link } from 'react-router';
import { useToast } from '../components/Toast';
import { ErrorState, LoadingBlock } from '../components/ui';
import { api } from '../lib/api';
import { fmtDay } from '../lib/format';
import { useApi } from '../lib/hooks';
import type { AdminProblemRow, Paged } from '../lib/types';
import { AdminHeader } from './AdminApp';

type DayRow = {
  date: string;
  is_today: boolean;
  is_past: boolean;
  entry: {
    source: 'auto' | 'override';
    problem: { id: number; number: number | null; number_label: string | null; title: string; difficulty: number };
    visible: boolean;
  } | null;
};
type DailyData = { today: string; auto_rotation: boolean; offset_minutes: number; days: DayRow[] };

function Picker({ date, onDone, onCancel }: { date: string; onDone: () => void; onCancel: () => void }) {
  const [q, setQ] = useState('');
  const toast = useToast();
  const list = useApi<Paged<AdminProblemRow>>(
    `/api/admin/problems?state=all&page_size=12${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ''}`,
    { admin: true },
  );
  const candidates = (list.data?.items ?? []).filter((p) => p.state === 'published' || p.state === 'scheduled');
  return (
    <div className="mt-3 rounded-lg border border-rule-strong bg-bg p-4">
      <input
        className="field"
        autoFocus
        placeholder="Search published problems by title or number"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Search problems"
      />
      <ul className="mt-3 max-h-72 divide-y divide-rule overflow-y-auto text-sm">
        {candidates.map((p) => (
          <li key={p.id}>
            <button
              className="flex w-full items-baseline gap-3 py-2.5 text-left hover:text-accent"
              onClick={async () => {
                try {
                  await api(`/api/admin/daily/${date}`, { method: 'PUT', admin: true, body: { problem_id: p.id } });
                  toast(`Problem ${p.number_label} set for ${fmtDay(date)}`);
                  onDone();
                } catch (e) {
                  toast((e as Error).message, 'error');
                }
              }}
            >
              <span className="numeral w-12 text-muted">{p.number_label}</span>
              <span className="flex-1 truncate">{p.title}</span>
              {p.state === 'scheduled' && <span className="text-xs text-accent">scheduled</span>}
            </button>
          </li>
        ))}
        {list.data && candidates.length === 0 && <li className="py-3 text-text-soft">No published problems match.</li>}
      </ul>
      <button className="btn btn-quiet btn-sm mt-2" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

export function DailyAdmin() {
  const { data, error, reload } = useApi<DailyData>('/api/admin/daily', { admin: true });
  const [picking, setPicking] = useState<string | null>(null);
  const toast = useToast();

  return (
    <>
      <AdminHeader
        title="Daily challenge"
        description="Problems are rotated automatically each day. Choose a specific problem for today or any future date."
      >
        <Link to="/admin/settings" className="btn btn-secondary">
          Rotation settings
        </Link>
      </AdminHeader>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <LoadingBlock lines={10} />
      ) : (
        <>
          {!data.auto_rotation && (
            <p className="mb-6 rounded-md border border-accent/40 bg-accent-wash px-4 py-3 text-sm">
              Automatic rotation is off. Days without a chosen problem will have no daily challenge.
            </p>
          )}
          {(
            [
              ['Today', data.days.filter((d) => d.is_today)],
              ['Upcoming', data.days.filter((d) => !d.is_today && !d.is_past).reverse()],
              ['Previous two weeks', data.days.filter((d) => d.is_past)],
            ] as const
          ).map(([heading, days]) => (
            <section key={heading} className="mb-10">
              <h2 className="mb-2 text-sm font-medium text-text-soft">{heading}</h2>
              <ol className="divide-y divide-rule border-y border-rule">
                {days.map((d) => (
                  <li key={d.date} className="py-4">
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                      <span className={`figures w-36 text-sm ${d.is_past ? 'text-muted' : 'text-text'}`}>
                        {fmtDay(d.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                      <span className="min-w-0 flex-1 text-sm">
                        {d.entry ? (
                          <>
                            <span className="numeral mr-2 text-muted">{d.entry.problem.number_label}</span>
                            <Link to={`/admin/problems/${d.entry.problem.id}`} className="hover:text-accent">
                              {d.entry.problem.title}
                            </Link>
                            <span className="ml-3 text-xs text-muted">{d.entry.source === 'override' ? 'chosen by you' : 'automatic'}</span>
                            {!d.entry.visible && <span className="ml-3 text-xs text-bad">not visible</span>}
                          </>
                        ) : d.is_past ? (
                          <span className="text-muted">No challenge</span>
                        ) : (
                          <span className="text-text-soft">
                            {data.auto_rotation ? 'Chosen automatically on the day' : 'No challenge planned'}
                          </span>
                        )}
                      </span>
                      {!d.is_past && (
                        <span className="flex gap-2">
                          <button className="btn btn-secondary btn-sm" onClick={() => setPicking(picking === d.date ? null : d.date)}>
                            {d.entry ? 'Change' : 'Choose problem'}
                          </button>
                          {d.entry?.source === 'override' && (
                            <button
                              className="btn btn-quiet btn-sm"
                              onClick={async () => {
                                try {
                                  await api(`/api/admin/daily/${d.date}`, { method: 'DELETE', admin: true });
                                  toast('Reset to automatic selection');
                                  reload();
                                } catch (e) {
                                  toast((e as Error).message, 'error');
                                }
                              }}
                            >
                              Use automatic
                            </button>
                          )}
                        </span>
                      )}
                    </div>
                    {picking === d.date && (
                      <Picker
                        date={d.date}
                        onCancel={() => setPicking(null)}
                        onDone={() => {
                          setPicking(null);
                          reload();
                        }}
                      />
                    )}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </>
      )}
    </>
  );
}

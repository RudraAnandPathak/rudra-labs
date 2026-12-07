import { Link } from 'react-router';
import { ErrorState, LoadingBlock } from '../components/ui';
import { fmtDateTime, fmtInt, fmtPct, timeAgo } from '../lib/format';
import { useApi } from '../lib/hooks';
import { AdminHeader } from './AdminApp';

type OverviewData = {
  counts: { draft: number; scheduled: number; published: number; archived: number };
  submissions: { total: number; correct: number; last_24h: number };
  upcoming: { id: number; number: number | null; title: string; published_at: string }[];
  drafts: { id: number; title: string; updated_at: string }[];
  daily: { challenge_date: string; source: string; id: number; number: number; title: string } | null;
  today: string;
};

export function Overview() {
  const { data, error, reload } = useApi<OverviewData>('/api/admin/overview', { admin: true });
  return (
    <>
      <AdminHeader title="Overview">
        <Link to="/admin/problems/new" className="btn btn-primary">
          New problem
        </Link>
      </AdminHeader>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <LoadingBlock lines={6} />
      ) : (
        <div className="space-y-10">
          <dl className="grid grid-cols-2 gap-6 md:grid-cols-4">
            {(
              [
                ['Published', data.counts.published, 'published'],
                ['Scheduled', data.counts.scheduled, 'scheduled'],
                ['Drafts', data.counts.draft, 'draft'],
                ['Archived', data.counts.archived, 'archived'],
              ] as const
            ).map(([label, n, state]) => (
              <Link key={label} to={`/admin/problems?state=${state}`} className="panel block p-5 hover:border-rule-strong">
                <dd className="numeral text-[2.25rem] leading-none">{fmtInt(n)}</dd>
                <dt className="mt-2 text-sm text-text-soft">{label}</dt>
              </Link>
            ))}
          </dl>

          <div className="grid gap-6 lg:grid-cols-3">
            <section className="panel p-6">
              <h2 className="text-sm font-medium">Submissions</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-text-soft">All time</dt>
                  <dd className="figures">{fmtInt(data.submissions.total)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-text-soft">Last 24 hours</dt>
                  <dd className="figures">{fmtInt(data.submissions.last_24h)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-text-soft">Success rate</dt>
                  <dd className="figures">{fmtPct(data.submissions.total ? data.submissions.correct / data.submissions.total : null)}</dd>
                </div>
              </dl>
            </section>
            <section className="panel p-6">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-medium">Today’s daily challenge</h2>
                <Link to="/admin/daily" className="text-xs text-accent hover:underline">
                  Manage
                </Link>
              </div>
              {data.daily ? (
                <div className="mt-4">
                  <p className="numeral text-[1.75rem] leading-none text-accent">{String(data.daily.number).padStart(4, '0')}</p>
                  <p className="mt-2 font-serif text-lg">{data.daily.title}</p>
                  <p className="mt-1 text-xs text-muted">{data.daily.source === 'override' ? 'Chosen by you' : 'Selected automatically'}</p>
                </div>
              ) : (
                <p className="mt-4 text-sm text-text-soft">None yet. Publish a problem to start the rotation.</p>
              )}
            </section>
            <section className="panel p-6">
              <h2 className="text-sm font-medium">Scheduled next</h2>
              {data.upcoming.length ? (
                <ul className="mt-4 space-y-3 text-sm">
                  {(data.upcoming as OverviewData['upcoming']).map((u) => (
                    <li key={u.id}>
                      <Link to={`/admin/problems/${u.id}`} className="block hover:text-accent">
                        {u.title}
                      </Link>
                      <span className="text-xs text-muted">{fmtDateTime(u.published_at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-text-soft">Nothing scheduled.</p>
              )}
            </section>
          </div>

          <section>
            <h2 className="mb-3 text-sm font-medium">Recent drafts</h2>
            {data.drafts.length ? (
              <ul className="divide-y divide-rule border-y border-rule text-sm">
                {data.drafts.map((d) => (
                  <li key={d.id}>
                    <Link to={`/admin/problems/${d.id}`} className="flex justify-between gap-4 py-3 hover:text-accent">
                      <span className="truncate">{d.title}</span>
                      <span className="shrink-0 text-muted">edited {timeAgo(d.updated_at)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-text-soft">No drafts.</p>
            )}
          </section>
        </div>
      )}
    </>
  );
}

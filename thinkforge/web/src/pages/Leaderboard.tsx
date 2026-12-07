import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { useToast } from '../components/Toast';
import { EmptyState, ErrorState, LoadingBlock, SectionHeading } from '../components/ui';
import { ApiError } from '../lib/api';
import { fmtInt, fmtPct } from '../lib/format';
import { useApi, useDocumentMeta } from '../lib/hooks';
import { useIdentity } from '../lib/identity';
import type { LeaderboardData } from '../lib/types';

function IdentityCard({ onChange }: { onChange: () => void }) {
  const { profile, hasIdentity, loading, update, forget, ensure } = useIdentity();
  const toast = useToast();
  const [handle, setHandle] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmForget, setConfirmForget] = useState(false);

  useEffect(() => setHandle(profile?.handle ?? ''), [profile?.handle]);

  async function rename(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await update({ handle: handle.trim() });
      toast('Name saved');
      onChange();
    } catch (e2) {
      const details = e2 instanceof ApiError ? (e2.details as { message: string }[] | undefined) : undefined;
      setErr(details?.[0]?.message ?? (e2 as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="identity" className="panel scroll-mt-24 p-6 md:p-8" aria-labelledby="identity-heading">
      <h2 id="identity-heading" className="font-serif text-[1.625rem]">
        Your anonymous identity
      </h2>
      <div className="mt-3 max-w-2xl space-y-2 text-sm leading-relaxed text-text-soft">
        <p>
          THINKFORGE has no accounts. The first time you answer a problem, this browser receives a random identifier and a generated name.
          Only that identifier is stored with your answers; no email, IP address or other personal detail is kept.
        </p>
        <p>
          The identity lives in this browser’s storage. Clearing site data, using a private window or switching device starts a new
          identity, and the old record cannot be recovered.
        </p>
      </div>

      {!hasIdentity ? (
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <p className="text-sm">You don’t have an identity yet. One is created with your first answer.</p>
          <button className="btn btn-secondary btn-sm" onClick={() => ensure().then(onChange)}>
            Create one now
          </button>
        </div>
      ) : loading && !profile ? (
        <div className="mt-6">
          <LoadingBlock lines={2} />
        </div>
      ) : profile ? (
        <div className="mt-7 grid gap-8 lg:grid-cols-[1fr_1fr]">
          <form onSubmit={rename} className="space-y-4">
            <div>
              <label htmlFor="handle" className="label">
                Display name
              </label>
              <div className="flex gap-2">
                <input
                  id="handle"
                  className="field"
                  value={handle}
                  maxLength={24}
                  onChange={(e) => setHandle(e.target.value)}
                  aria-invalid={!!err}
                  aria-describedby={err ? 'handle-err' : 'handle-hint'}
                />
                <button className="btn btn-secondary" disabled={busy || handle.trim() === profile.handle || handle.trim().length < 3}>
                  Save
                </button>
              </div>
              {err ? (
                <p id="handle-err" role="alert" className="mt-1.5 text-xs text-bad">
                  {err}
                </p>
              ) : (
                <p id="handle-hint" className="mt-1.5 text-xs text-muted">
                  3 to 24 letters, digits, spaces, dots or dashes. Avoid your real name.
                </p>
              )}
            </div>
            <label className="flex cursor-pointer items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--accent)]"
                checked={profile.show_on_leaderboard}
                onChange={async (e) => {
                  try {
                    await update({ show_on_leaderboard: e.target.checked });
                    toast(e.target.checked ? 'You appear on the leaderboard' : 'You are hidden from the leaderboard');
                    onChange();
                  } catch (e2) {
                    toast((e2 as Error).message, 'error');
                  }
                }}
              />
              Show me on the public leaderboard
            </label>
          </form>
          <div>
            <dl className="grid grid-cols-4 gap-4">
              {[
                ['Rank', profile.standing.rank ? `#${profile.standing.rank}` : 'n/a'],
                ['Points', fmtInt(profile.standing.points)],
                ['Solved', fmtInt(profile.standing.solved)],
                ['Accuracy', fmtPct(profile.standing.accuracy)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dd className="numeral text-[1.75rem] leading-none">{v}</dd>
                  <dt className="mt-1.5 text-[0.8125rem] text-muted">{k}</dt>
                </div>
              ))}
            </dl>
            <div className="mt-6 border-t border-rule pt-4 text-sm">
              {confirmForget ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-text">Delete this identity and all {profile.standing.attempts} of its answers?</span>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={async () => {
                      try {
                        await forget();
                        toast('Identity deleted');
                        setConfirmForget(false);
                        onChange();
                      } catch (e2) {
                        toast((e2 as Error).message, 'error');
                      }
                    }}
                  >
                    Delete permanently
                  </button>
                  <button className="btn btn-quiet btn-sm" onClick={() => setConfirmForget(false)}>
                    Keep it
                  </button>
                </div>
              ) : (
                <button className="text-text-soft underline-offset-4 hover:text-bad hover:underline" onClick={() => setConfirmForget(true)}>
                  Forget this browser’s identity
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function Leaderboard() {
  useDocumentMeta('Leaderboard', 'Anonymous THINKFORGE participants ranked by difficulty-weighted points, problems solved and accuracy.');
  const lb = useApi<LeaderboardData>('/api/leaderboard?limit=100');
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === '#identity') document.getElementById('identity')?.scrollIntoView();
  }, [hash, lb.data]);

  return (
    <div className="wrap pb-10 pt-12">
      <h1 className="font-serif text-[2.75rem] leading-tight tracking-[-0.02em]">Leaderboard</h1>
      <p className="mt-3 max-w-2xl text-text-soft">
        Ranked by difficulty-weighted points, then problems solved, accuracy and participation.
        {lb.data && (
          <span className="figures">
            {' '}
            Points per correct answer: {lb.data.scoring.map((s) => `${s.label.toLowerCase()} ${s.points}`).join(', ')}.
          </span>
        )}
      </p>

      <div className="mt-10">
        <IdentityCard onChange={lb.reload} />
      </div>

      <section className="mt-14" aria-labelledby="ranking">
        <SectionHeading
          id="ranking"
          title="Rankings"
          aside={lb.data ? <span className="figures text-muted">{fmtInt(lb.data.total_ranked)} ranked</span> : null}
        />
        {lb.error ? (
          lb.error.code === 'leaderboard_disabled' ? (
            <EmptyState title="The leaderboard is switched off">{lb.error.message}</EmptyState>
          ) : (
            <ErrorState error={lb.error} onRetry={lb.reload} />
          )
        ) : !lb.data ? (
          <LoadingBlock lines={8} />
        ) : lb.data.items.length === 0 ? (
          <EmptyState
            title="Nobody is ranked yet"
            action={
              <Link className="btn btn-primary btn-sm" to="/problems">
                Solve the first problem
              </Link>
            }
          >
            Answer any problem to appear here.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-[0.9375rem]">
              <thead className="text-xs text-muted">
                <tr className="border-b border-rule">
                  <th scope="col" className="w-16 py-2 font-normal">
                    Rank
                  </th>
                  <th scope="col" className="py-2 font-normal">
                    Participant
                  </th>
                  <th scope="col" className="py-2 text-right font-normal">
                    Points
                  </th>
                  <th scope="col" className="py-2 text-right font-normal">
                    Solved
                  </th>
                  <th scope="col" className="py-2 text-right font-normal">
                    Accuracy
                  </th>
                  <th scope="col" className="py-2 text-right font-normal">
                    Attempts
                  </th>
                </tr>
              </thead>
              <tbody className="figures">
                {lb.data.items.map((r) => {
                  const mine = lb.data!.me?.handle === r.handle;
                  return (
                    <tr key={r.handle} className={`border-b border-rule ${mine ? 'bg-accent-wash' : ''}`}>
                      <td className={`numeral py-3.5 text-[1.25rem] ${r.rank <= 3 ? 'text-accent' : 'text-muted'}`}>{r.rank}</td>
                      <td className="py-3.5">
                        {r.handle}
                        {mine && <span className="ml-2 text-xs text-accent">you</span>}
                      </td>
                      <td className="py-3.5 text-right text-text">{fmtInt(r.points)}</td>
                      <td className="py-3.5 text-right">{fmtInt(r.solved)}</td>
                      <td className="py-3.5 text-right">{fmtPct(r.accuracy)}</td>
                      <td className="py-3.5 text-right text-text-soft">{fmtInt(r.attempts)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

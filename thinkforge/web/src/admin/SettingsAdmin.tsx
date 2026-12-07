import { useEffect, useState } from 'react';
import { useToast } from '../components/Toast';
import { ErrorState, LoadingBlock } from '../components/ui';
import { adminToken, api } from '../lib/api';
import { useApi } from '../lib/hooks';
import type { AdminSettings } from '../lib/types';
import { AdminHeader } from './AdminApp';

function Toggle({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-6 py-5">
      <div>
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <p className="mt-0.5 text-sm text-text-soft">{hint}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-1 h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-rule-strong'}`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[22px]' : 'translate-x-0.5'}`}
        />
      </button>
    </div>
  );
}

export function SettingsAdmin() {
  const { data, error, reload } = useApi<{ settings: AdminSettings }>('/api/admin/settings', { admin: true });
  const [s, setS] = useState<AdminSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => {
    if (data) setS(data.settings);
  }, [data]);

  async function save() {
    if (!s) return;
    setBusy(true);
    try {
      const r = await api<{ settings: AdminSettings }>('/api/admin/settings', { method: 'PUT', admin: true, body: s });
      setS(r.settings);
      toast('Settings saved');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const offsetH = s ? s.daily_utc_offset_minutes / 60 : 0;

  return (
    <>
      <AdminHeader title="Settings" />
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !s ? (
        <LoadingBlock lines={8} />
      ) : (
        <div className="max-w-2xl">
          <div className="divide-y divide-rule border-y border-rule">
            <Toggle
              id="sub"
              label="Accept answers"
              hint="Turn off to pause all submissions, for example during maintenance."
              checked={s.submissions_open}
              onChange={(v) => setS({ ...s, submissions_open: v })}
            />
            <Toggle
              id="lb"
              label="Public leaderboard"
              hint="Hide the leaderboard without affecting scores."
              checked={s.leaderboard_enabled}
              onChange={(v) => setS({ ...s, leaderboard_enabled: v })}
            />
            <Toggle
              id="rot"
              label="Automatic daily rotation"
              hint="Pick a daily challenge automatically when you haven't chosen one."
              checked={s.daily_auto_rotation}
              onChange={(v) => setS({ ...s, daily_auto_rotation: v })}
            />
            <div className="grid gap-5 py-5 sm:grid-cols-2">
              <div>
                <label htmlFor="rw" className="label">
                  Don’t repeat a daily problem within
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="rw"
                    type="number"
                    min={0}
                    max={3650}
                    className="field figures w-28"
                    value={s.daily_repeat_window_days}
                    onChange={(e) => setS({ ...s, daily_repeat_window_days: Number(e.target.value) })}
                  />
                  <span className="text-sm text-text-soft">days</span>
                </div>
              </div>
              <div>
                <label htmlFor="tz" className="label">
                  Daily challenge changes at midnight in
                </label>
                <select
                  id="tz"
                  className="field"
                  value={s.daily_utc_offset_minutes}
                  onChange={(e) => setS({ ...s, daily_utc_offset_minutes: Number(e.target.value) })}
                >
                  {[
                    -720, -600, -480, -420, -360, -300, -240, -180, 0, 60, 120, 180, 210, 240, 270, 300, 330, 345, 360, 420, 480, 540, 570,
                    600, 720, 780, 840,
                  ].map((m) => (
                    <option key={m} value={m}>
                      UTC{m === 0 ? '' : `${m > 0 ? '+' : '−'}${Math.floor(Math.abs(m) / 60)}:${String(Math.abs(m) % 60).padStart(2, '0')}`}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-muted">
                  Currently UTC{offsetH >= 0 ? '+' : ''}
                  {offsetH}.
                </p>
              </div>
            </div>
            <div className="py-5">
              <label htmlFor="ann" className="label">
                Homepage announcement
              </label>
              <input
                id="ann"
                className="field"
                maxLength={280}
                value={s.site_announcement}
                onChange={(e) => setS({ ...s, site_announcement: e.target.value })}
                placeholder="Optional one-line notice shown at the top of the homepage"
              />
            </div>
          </div>
          <button className="btn btn-primary mt-6" onClick={save} disabled={busy}>
            {busy ? 'Saving…' : 'Save settings'}
          </button>

          <section className="mt-14 border-t border-rule pt-6">
            <h2 className="font-medium">Sessions</h2>
            <p className="mt-1 text-sm text-text-soft">
              Sign out every publisher session on every device, including this one. Use this if a device was lost.
            </p>
            <button
              className="btn btn-danger mt-4"
              onClick={async () => {
                if (!window.confirm('Sign out everywhere?')) return;
                try {
                  await api('/api/admin/logout-all', { method: 'POST', admin: true });
                } finally {
                  adminToken.set(null);
                }
              }}
            >
              Sign out everywhere
            </button>
            <p className="mt-3 text-xs text-muted">
              To change the password, generate a new hash with scripts/hash-password.mjs and update the ADMIN_PASSWORD_HASH secret.
            </p>
          </section>
        </div>
      )}
    </>
  );
}

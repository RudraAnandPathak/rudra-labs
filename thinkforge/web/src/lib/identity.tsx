import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError, ensureParticipant, participantToken } from './api';
import type { Profile } from './types';

type IdentityCtx = {
  hasIdentity: boolean;
  profile: Profile | null;
  loading: boolean;
  refresh: () => Promise<void>;
  ensure: () => Promise<void>;
  update: (patch: { handle?: string; show_on_leaderboard?: boolean }) => Promise<void>;
  forget: () => Promise<void>;
};

const Ctx = createContext<IdentityCtx | null>(null);

export function IdentityProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => participantToken.get());
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const sync = () => setToken(participantToken.get());
    window.addEventListener('thinkforge:identity', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('thinkforge:identity', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!participantToken.get()) {
      setProfile(null);
      return;
    }
    setLoading(true);
    try {
      const r = await api<{ profile: Profile }>('/api/participants/me');
      setProfile(r.profile);
    } catch (e) {
      // The server no longer recognises this identity (e.g. it was forgotten): drop it.
      if (e instanceof ApiError && e.status === 401) participantToken.set(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [token, refresh]);

  const value = useMemo<IdentityCtx>(
    () => ({
      hasIdentity: !!token,
      profile,
      loading,
      refresh,
      ensure: async () => {
        await ensureParticipant();
      },
      update: async (patch) => {
        const r = await api<{ profile: Profile }>('/api/participants/me', { method: 'PATCH', body: patch });
        setProfile(r.profile);
      },
      forget: async () => {
        await api('/api/participants/me', { method: 'DELETE' });
        participantToken.set(null);
        setProfile(null);
      },
    }),
    [token, profile, loading, refresh],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useIdentity(): IdentityCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useIdentity outside IdentityProvider');
  return v;
}

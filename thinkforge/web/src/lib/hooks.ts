import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from './api';

export type Query<T> = {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
  reload: () => void;
  setData: (d: T | null) => void;
};

/** Fetches `path` (null = skip). Re-fetches when the path or the identity changes. */
export function useApi<T>(path: string | null, opts: { admin?: boolean } = {}): Query<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState<boolean>(path !== null);
  const [nonce, setNonce] = useState(0);
  const admin = opts.admin ?? false;

  useEffect(() => {
    const onIdentity = () => setNonce((n) => n + 1);
    window.addEventListener('thinkforge:identity', onIdentity);
    return () => window.removeEventListener('thinkforge:identity', onIdentity);
  }, []);

  useEffect(() => {
    if (path === null) {
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    api<T>(path, { signal: ctrl.signal, admin })
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if ((e as Error).name === 'AbortError') return;
        setError(e instanceof ApiError ? e : new ApiError(0, 'unknown', String(e)));
        setLoading(false);
      });
    return () => ctrl.abort();
  }, [path, admin, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, error, loading, reload, setData };
}

export function useDocumentMeta(title: string, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} | THINKFORGE` : 'THINKFORGE: Think. Solve. Discover.';
    if (description) {
      let tag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
      if (!tag) {
        tag = document.createElement('meta');
        tag.name = 'description';
        document.head.appendChild(tag);
      }
      tag.content = description.slice(0, 160);
    }
  }, [title, description]);
}

/** Warn before leaving a page with unsaved edits. */
export function useUnsavedWarning(dirty: boolean) {
  const ref = useRef(dirty);
  ref.current = dirty;
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (ref.current) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);
}

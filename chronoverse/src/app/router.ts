import { useEffect, useState } from 'react';

export interface Loc { path: string[]; query: URLSearchParams; raw: string }

/** Hash routes like "#/civilisations/maurya?tab=x". Works on static hosting without server rewrites. */
const read = (): Loc => {
  const h = location.hash.replace(/^#\/?/, '');
  const [p, q = ''] = h.split('?');
  return { path: p.split('/').filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(q), raw: h };
};

export function useLoc(): Loc {
  const [l, set] = useState(read);
  useEffect(() => {
    const on = () => { set(read()); window.scrollTo({ top: 0 }); document.getElementById('main')?.scrollTo({ top: 0 }); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return l;
}

export const go = (to: string) => { location.hash = to.startsWith('#') ? to : `#/${to.replace(/^\//, '')}`; };

/** Update query params in place without adding a history entry per keystroke. */
export function setQuery(params: Record<string, string | null>, replace = true) {
  const l = read();
  for (const [k, v] of Object.entries(params)) { if (v === null || v === '') l.query.delete(k); else l.query.set(k, v); }
  const qs = l.query.toString();
  const next = `#/${l.path.join('/')}${qs ? `?${qs}` : ''}`;
  if (replace) history.replaceState(null, '', next); else location.hash = next;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { Logo } from '../components/Layout';
import { useToast } from '../components/Toast';
import { api, adminToken } from '../lib/api';
import { useDocumentMeta } from '../lib/hooks';
import { useTheme } from '../lib/theme';

function useAdminToken() {
  const [token, setToken] = useState(() => adminToken.get());
  useEffect(() => {
    const sync = () => setToken(adminToken.get());
    window.addEventListener('thinkforge:admin', sync);
    return () => window.removeEventListener('thinkforge:admin', sync);
  }, []);
  return token;
}

function useNoIndex() {
  useEffect(() => {
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = 'noindex, nofollow';
    document.head.appendChild(m);
    return () => m.remove();
  }, []);
}

function Login() {
  useDocumentMeta('Publisher sign-in');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ token: string }>('/api/admin/login', { method: 'POST', body: { password } });
      adminToken.set(r.token);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
      setPassword('');
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-5">
      <form onSubmit={submit} className="panel w-full max-w-sm p-8">
        <Link to="/" className="inline-flex items-center gap-2.5">
          <Logo className="h-6 w-6 text-text" />
          <span className="font-serif text-lg font-semibold tracking-[0.14em]">THINKFORGE</span>
        </Link>
        <h1 className="mt-8 font-serif text-[1.75rem]">Publisher sign-in</h1>
        <p className="mt-1 text-sm text-text-soft">For the person who publishes problems. Visitors don’t need an account.</p>
        <label htmlFor="pw" className="label mt-6">
          Password
        </label>
        <input
          id="pw"
          type="password"
          className="field"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? 'pw-err' : undefined}
          required
          autoFocus
        />
        {error && (
          <p id="pw-err" role="alert" className="mt-2 text-sm text-bad">
            {error}
          </p>
        )}
        <button className="btn btn-primary mt-6 w-full" disabled={busy || !password}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="mt-4 text-xs text-muted">Sessions last 12 hours and end when this tab closes.</p>
      </form>
    </div>
  );
}

const NAV = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/problems', label: 'Problems' },
  { to: '/admin/daily', label: 'Daily challenge' },
  { to: '/admin/images', label: 'Images' },
  { to: '/admin/fields', label: 'Fields' },
  { to: '/admin/settings', label: 'Settings' },
];

export function AdminApp() {
  useNoIndex();
  const token = useAdminToken();
  const navigate = useNavigate();
  const toast = useToast();
  const [theme, toggle] = useTheme();

  if (!token) return <Login />;

  return (
    <div className="min-h-screen md:grid md:grid-cols-[14rem_1fr]">
      <aside className="border-b border-rule bg-bg-raised md:sticky md:top-0 md:h-screen md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-5 py-5">
          <Link to="/admin" className="inline-flex items-center gap-2">
            <Logo className="h-5 w-5 text-text" />
            <span className="font-serif font-semibold tracking-[0.14em]">THINKFORGE</span>
          </Link>
        </div>
        <p className="px-5 text-xs text-muted">Publisher</p>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 pt-2 md:flex-col md:overflow-visible" aria-label="Publisher">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-md px-3 py-2 text-sm transition-colors ${isActive ? 'bg-surface text-text' : 'text-text-soft hover:bg-surface hover:text-text'}`
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden space-y-1 border-t border-rule px-3 py-3 md:absolute md:bottom-0 md:left-0 md:right-0 md:block">
          <Link to="/" className="block rounded-md px-3 py-2 text-sm text-text-soft hover:bg-surface hover:text-text">
            View site
          </Link>
          <button
            className="block w-full rounded-md px-3 py-2 text-left text-sm text-text-soft hover:bg-surface hover:text-text"
            onClick={toggle}
          >
            {theme === 'dark' ? 'Light theme' : 'Dark theme'}
          </button>
          <button
            className="block w-full rounded-md px-3 py-2 text-left text-sm text-text-soft hover:bg-surface hover:text-text"
            onClick={() => {
              adminToken.set(null);
              toast('Signed out', 'info');
              navigate('/admin');
            }}
          >
            Sign out
          </button>
        </div>
      </aside>
      <main id="main" className="min-w-0 px-5 py-8 md:px-10 md:py-10">
        <Outlet />
        <div className="mt-16 flex gap-4 border-t border-rule pt-4 text-sm md:hidden">
          <Link to="/" className="text-text-soft">
            View site
          </Link>
          <button className="text-text-soft" onClick={() => adminToken.set(null)}>
            Sign out
          </button>
        </div>
      </main>
    </div>
  );
}

export function AdminHeader({ title, children, description }: { title: string; children?: React.ReactNode; description?: string }) {
  useDocumentMeta(`${title} (publisher)`);
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
      <div>
        <h1 className="font-serif text-[2rem] leading-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-text-soft">{description}</p>}
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
}

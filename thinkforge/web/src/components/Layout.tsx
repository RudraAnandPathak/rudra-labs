import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useIdentity } from '../lib/identity';
import { useTheme } from '../lib/theme';

export function Logo({ className = 'h-6 w-6' }: { className?: string }) {
  // The "therefore" sign: three points, the shape of a conclusion.
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="8" r="3.6" fill="var(--accent)" />
      <circle cx="7.5" cy="23" r="3.6" fill="currentColor" />
      <circle cx="24.5" cy="23" r="3.6" fill="currentColor" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <Link to="/" className="group inline-flex items-center gap-2.5" aria-label="THINKFORGE home">
      <Logo className="h-[22px] w-[22px] text-text" />
      <span className="font-serif text-[1.3rem] font-semibold tracking-[0.14em] text-text">THINKFORGE</span>
    </Link>
  );
}

const NAV = [
  { to: '/problems', label: 'Problems' },
  { to: '/daily', label: 'Daily' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/stats', label: 'Statistics' },
];

function ThemeToggle() {
  const [theme, toggle] = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button className="btn btn-quiet btn-sm" onClick={toggle} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}>
      {theme === 'dark' ? (
        <svg viewBox="0 0 20 20" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <circle cx="10" cy="10" r="3.5" />
          <path
            d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 20 20" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M16 12.5A6.5 6.5 0 017.5 4a6.5 6.5 0 108.5 8.5z" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { profile } = useIdentity();
  useEffect(() => setOpen(false), [location.pathname]);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-3 py-2 text-[0.9375rem] transition-colors ${isActive ? 'text-text' : 'text-text-soft hover:text-text'}`;

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-bg/90 backdrop-blur supports-[backdrop-filter]:bg-bg/75">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:rounded focus:bg-surface focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <div className="wrap flex h-16 items-center justify-between gap-4">
        <Wordmark />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={linkClass}>
              {({ isActive }) => (
                <span className="relative">
                  {n.label}
                  {isActive && <span className="absolute -bottom-[21px] left-0 right-0 h-[2px] bg-accent" />}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          {profile ? (
            <Link
              to="/leaderboard#identity"
              className="hidden max-w-[11rem] truncate rounded-md px-2.5 py-1.5 text-sm text-text-soft hover:text-text lg:inline-block"
              title="Your browser identity"
            >
              {profile.handle}
            </Link>
          ) : null}
          <ThemeToggle />
          <button
            className="btn btn-quiet btn-sm md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              {open ? <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" /> : <path d="M3 6h14M3 10h14M3 14h14" strokeLinecap="round" />}
            </svg>
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" className="border-t border-rule md:hidden" aria-label="Main">
          <div className="wrap flex flex-col py-2">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) => `rounded-md px-1 py-3 text-base ${isActive ? 'text-accent' : 'text-text'}`}
              >
                {n.label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-24 border-t border-rule">
      <div className="wrap grid gap-8 py-10 text-sm text-text-soft md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm">
          <Wordmark />
          <p className="mt-3">
            An open archive of problems in mathematics, science and computation. Every answer is checked on the server; every solution is
            revealed once you commit to an answer.
          </p>
        </div>
        <div>
          <p className="mb-2 font-medium text-text">Explore</p>
          <ul className="space-y-1.5">
            <li>
              <Link className="hover:text-text" to="/problems">
                Problem archive
              </Link>
            </li>
            <li>
              <Link className="hover:text-text" to="/daily">
                Daily challenge
              </Link>
            </li>
            <li>
              <Link className="hover:text-text" to="/stats">
                Platform statistics
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="mb-2 font-medium text-text">Your record</p>
          <ul className="space-y-1.5">
            <li>
              <Link className="hover:text-text" to="/leaderboard#identity">
                How anonymous identities work
              </Link>
            </li>
            <li>
              <Link className="hover:text-text" to="/leaderboard">
                Leaderboard
              </Link>
            </li>
            <li>
              <Link className="hover:text-text" to="/admin">
                Publisher sign-in
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

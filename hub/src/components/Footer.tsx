import Link from 'next/link';
import { SITE, NAV, MENU_EXTRA } from '@/lib/site';

export function Footer({ projectCount }: { projectCount: number }) {
  return (
    <footer className="relative border-t hairline px-5 pb-10 pt-20 md:px-10" style={{ borderColor: 'var(--line)' }}>
      <div className="mx-auto grid max-w-[1600px] gap-16 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="display text-[clamp(2.4rem,6vw,5rem)]">
            {SITE.motto.replace('.', '')}
            <span className="text-violet">.</span>
          </p>
          <p className="mt-6 max-w-md text-[0.95rem] text-mute">
            Rudra Labs is an independent technology initiative. {projectCount} projects, built one at a time.
          </p>
        </div>
        <nav aria-label="Footer" className="grid content-start gap-3 text-[0.95rem]">
          <span className="eyebrow mb-2">Explore</span>
          {[...NAV, ...MENU_EXTRA].map((n) => (
            <Link key={n.href} href={n.href} className="link-u w-fit">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="grid content-start gap-3 text-[0.95rem]">
          <span className="eyebrow mb-2">Elsewhere</span>
          {SITE.social.length === 0 ? (
            <p className="max-w-[16rem] text-mute">No public profiles yet. The contact page is the way to reach us.</p>
          ) : (
            SITE.social.map((s) => (
              <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="link-u w-fit">
                {s.label}
              </a>
            ))
          )}
        </div>
      </div>
      <div className="mx-auto mt-20 flex max-w-[1600px] flex-wrap items-center justify-between gap-4 text-[0.78rem] text-mute">
        <span>© {new Date().getFullYear()} Rudra Labs</span>
        <span className="eyebrow">Built on Cloudflare</span>
      </div>
    </footer>
  );
}

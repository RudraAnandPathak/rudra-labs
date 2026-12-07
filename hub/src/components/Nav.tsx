'use client';

import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { MENU_EXTRA, NAV } from '@/lib/site';

export function Nav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 text-white mix-blend-difference">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-5 py-5 md:px-10">
          <Link href="/" className="display text-[1.05rem] tracking-[-0.03em]" aria-label="Rudra Labs, home">
            RUDRA LABS<span className="text-[#9b87ff]">.</span>
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-9 md:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={isActive(n.href) ? 'page' : undefined}
                className={`link-u text-[0.85rem] ${isActive(n.href) ? 'opacity-100' : 'opacity-70 hover:opacity-100'}`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="menu-overlay"
            className="group flex items-center gap-3 text-[0.8rem]"
          >
            <span className="eyebrow !text-white/80">{open ? 'Close' : 'Menu'}</span>
            <span className="relative block h-3 w-7" aria-hidden>
              <span className={`absolute left-0 h-px w-full bg-current transition-all duration-500 ${open ? 'top-1/2 rotate-45' : 'top-0 group-hover:w-5'}`} />
              <span className={`absolute left-0 h-px bg-current transition-all duration-500 ${open ? 'top-1/2 w-full -rotate-45' : 'bottom-0 w-5 group-hover:w-full'}`} />
            </span>
          </button>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="menu-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            className="fixed inset-0 z-40 flex flex-col justify-between bg-obsidian px-5 pb-8 pt-28 md:px-10"
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.7, ease: [0.76, 0, 0.24, 1] }}
          >
            <ul className="grid gap-1">
              {[...NAV, ...MENU_EXTRA].map((n, i) => (
                <li key={n.href} className="overflow-hidden">
                  <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} transition={{ delay: 0.2 + i * 0.05, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
                    <Link href={n.href} className="display group flex items-baseline gap-4 py-1 text-[clamp(2.6rem,9vw,6.5rem)] transition-colors hover:text-violet">
                      <span className="eyebrow !text-mute !tracking-widest">{String(i + 1).padStart(2, '0')}</span>
                      {n.label}
                    </Link>
                  </motion.div>
                </li>
              ))}
            </ul>
            <p className="eyebrow max-w-md">An independent technology initiative. Build things that matter.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

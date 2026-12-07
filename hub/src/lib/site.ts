/** Site-wide constants. Everything here is real: no invented socials, addresses or history. */
export const SITE = {
  name: 'Rudra Labs',
  tagline: 'Technology Without Boundaries.',
  motto: 'Build things that matter.',
  description:
    'Rudra Labs is an independent technology initiative building intelligent products and exploring emerging technologies across science, civic data, finance, agriculture and more.',
  /** Set NEXT_PUBLIC_SITE_URL at build time to your production URL (see docs/DEPLOYMENT.md). */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://rudra-labs.pages.dev').replace(/\/$/, ''),
  /** Official social profiles. Leave empty until real ones exist. Never invent URLs. */
  social: [] as { label: string; href: string }[],
};

export const NAV = [
  { href: '/', label: 'Home' },
  { href: '/work/', label: 'Work' },
  { href: '/domains/', label: 'Domains' },
  { href: '/about/', label: 'About' },
  { href: '/contact/', label: 'Contact' },
];

export const MENU_EXTRA = [
  { href: '/universe/', label: 'The Universe' },
  { href: '/engineering/', label: 'Engineering' },
];

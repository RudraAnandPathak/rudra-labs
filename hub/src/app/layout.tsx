import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Footer } from '@/components/Footer';
import { JsonLd } from '@/components/JsonLd';
import { Nav } from '@/components/Nav';
import { getRegistry } from '@/lib/registry';
import { SITE } from '@/lib/site';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name}. ${SITE.tagline}`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: {
    type: 'website',
    siteName: SITE.name,
    title: `${SITE.name}. ${SITE.tagline}`,
    description: SITE.description,
    url: SITE.url,
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Rudra Labs. Technology Without Boundaries.' }],
  },
  twitter: { card: 'summary_large_image', title: `${SITE.name}. ${SITE.tagline}`, description: SITE.description, images: ['/og.png'] },
  alternates: { canonical: '/' },
};

export const viewport: Viewport = {
  themeColor: '#08080a',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const { stats } = getRegistry();
  return (
    <html lang="en">
      <body className="grain">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded focus:bg-bone focus:px-4 focus:py-2 focus:text-ink">
          Skip to content
        </a>
        <JsonLd data={{ '@context': 'https://schema.org', '@graph': [{ '@type': 'Organization', name: SITE.name, url: SITE.url, slogan: SITE.tagline }, { '@type': 'WebSite', name: SITE.name, url: SITE.url }] }} />
        <Nav />
        <main id="main">{children}</main>
        <Footer projectCount={stats.total} />
      </body>
    </html>
  );
}

import { apiOrigin, escapeHtml, type Env } from './_shared';

export const onRequestGet: PagesFunction<Env> = async (ctx) => {
  const site = new URL(ctx.request.url).origin;
  const urls = ['/', '/problems', '/daily', '/leaderboard', '/stats'].map((p) => `<url><loc>${escapeHtml(site + p)}</loc></url>`);
  const origin = apiOrigin(ctx.env);
  if (origin) {
    try {
      const res = await fetch(`${origin}/api/sitemap`);
      if (res.ok) {
        const { problems } = (await res.json()) as { problems: { number: number; updated_at: string }[] };
        for (const p of problems) {
          urls.push(
            `<url><loc>${escapeHtml(`${site}/problem/${String(p.number).padStart(4, '0')}`)}</loc><lastmod>${p.updated_at.slice(0, 10)}</lastmod></url>`,
          );
        }
      }
    } catch {
      /* fall back to static URLs */
    }
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
};

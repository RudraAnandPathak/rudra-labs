export const onRequestGet: PagesFunction = async (ctx) => {
  const site = new URL(ctx.request.url).origin;
  return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${site}/sitemap.xml\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
  });
};

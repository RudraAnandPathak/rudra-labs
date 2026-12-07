// Server-side metadata for problem pages: search engines and link previews get the
// problem's real title and description even though the page itself is a SPA.
import { apiOrigin, escapeHtml, plain, type Env } from '../_shared';

type ProblemPayload = { problem: { number_label: string; title: string; excerpt: string; category: { name: string } } };

export const onRequestGet: PagesFunction<Env> = async (ctx) => {
  const page = await ctx.env.ASSETS.fetch(new URL('/', ctx.request.url));
  const num = String(ctx.params.num ?? '');
  const origin = apiOrigin(ctx.env);
  if (!origin || !/^\d{1,7}$/.test(num)) return page;

  let data: ProblemPayload | null = null;
  try {
    const res = await fetch(`${origin}/api/problems/${Number(num)}`, { cf: { cacheTtl: 300 } } as RequestInit);
    if (res.ok) data = (await res.json()) as ProblemPayload;
  } catch {
    return page;
  }
  if (!data) return page;

  const p = data.problem;
  const title = escapeHtml(`Problem ${p.number_label}: ${p.title} | THINKFORGE`);
  const desc = escapeHtml(plain(`${p.category.name}. ${p.excerpt}`).slice(0, 160));
  const canonical = escapeHtml(new URL(`/problem/${p.number_label}`, ctx.request.url).toString());

  return new HTMLRewriter()
    .on('title', { element: (el) => void el.setInnerContent(title, { html: true }) })
    .on('meta[name="description"]', { element: (el) => void el.setAttribute('content', desc) })
    .on('meta[property="og:title"]', { element: (el) => void el.setAttribute('content', title) })
    .on('meta[property="og:description"]', { element: (el) => void el.setAttribute('content', desc) })
    .on('head', { element: (el) => void el.append(`<link rel="canonical" href="${canonical}" />`, { html: true }) })
    .transform(page);
};

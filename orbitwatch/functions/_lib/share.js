import { escapeHtml } from './celestrak.js';

/** Minimal HTML page with Open Graph tags that forwards people into the app. */
export function sharePage({ origin, title, description, target }) {
  const t = escapeHtml(title);
  const d = escapeHtml(description);
  const url = escapeHtml(origin + target);
  const img = escapeHtml(`${origin}/og-image.png`);
  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${t}</title>
<meta name="description" content="${d}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="OrbitWatch · Rudra Labs">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta http-equiv="refresh" content="0; url=${url}">
<style>body{background:#05070f;color:#cfe3ff;font:16px system-ui;display:grid;place-items:center;height:100vh;margin:0}a{color:#7cf3ff}</style>
</head><body><p>Opening <a href="${url}">${t}</a> in OrbitWatch…</p>
<script>location.replace(${JSON.stringify(target)})</script>
</body></html>`, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}

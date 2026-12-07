export type Env = { ASSETS: Fetcher; API_ORIGIN?: string };

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Strip Markdown/LaTeX syntax for use in meta descriptions. */
export const plain = (s: string) =>
  s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\$\$?([^$]*)\$\$?/g, '$1')
    .replace(/[\\*_`#>{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export function apiOrigin(env: Env): string | null {
  return env.API_ORIGIN ? env.API_ORIGIN.replace(/\/$/, '') : null;
}

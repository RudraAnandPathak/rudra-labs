// Writes dist/_headers (Cloudflare Pages) with a Content-Security-Policy that
// allows exactly the configured API origin for data and images.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

function envValue(name) {
  if (process.env[name]) return process.env[name];
  for (const f of ['.env.production.local', '.env.production', '.env.local', '.env']) {
    if (!existsSync(f)) continue;
    const m = readFileSync(f, 'utf8').match(new RegExp(`^${name}=(.*)$`, 'm'));
    if (m) return m[1].trim().replace(/^['"]|['"]$/g, '');
  }
  return '';
}

const base = envValue('VITE_API_BASE');
let apiOrigin = '';
try {
  apiOrigin = base ? new URL(base).origin : '';
} catch {
  console.warn(`VITE_API_BASE is not a valid URL: ${base}`);
}

const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: ${apiOrigin}`.trim(),
  "font-src 'self' data:",
  `connect-src 'self' ${apiOrigin}`.trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const headers = `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/admin/*
  X-Robots-Tag: noindex, nofollow
`;
writeFileSync('dist/_headers', headers);
console.log(`dist/_headers written (API origin: ${apiOrigin || 'none'})`);

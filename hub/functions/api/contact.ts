/// <reference types="@cloudflare/workers-types" />
/**
 * POST /api/contact — stores a contact message in Cloudflare D1.
 * Binding required: DB (see wrangler.toml). Optional secret: IP_SALT.
 * Protections: same-origin check, honeypot, minimum fill time, validation,
 * and a per-hashed-IP rate limit (5 messages per hour). No raw IPs are stored.
 */
interface Env {
  DB: D1Database;
  IP_SALT?: string;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ ok: false, error: 'Forbidden.' }, 403);
  if (!env.DB) return json({ ok: false, error: 'Contact storage is not configured.' }, 503);

  let b: Record<string, unknown>;
  try {
    b = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'Invalid request.' }, 400);
  }
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  // Honeypot: bots fill the hidden field. Pretend success.
  if (str(b.website, 200)) return json({ ok: true });
  // Humans need more than 2.5s to fill the form.
  if (typeof b.elapsed === 'number' && b.elapsed < 2500) return json({ ok: false, error: 'Please take a moment to write your message.' }, 400);

  const name = str(b.name, 100);
  const email = str(b.email, 200);
  const subject = str(b.subject, 150);
  const message = str(b.message, 4000);
  if (!name) return json({ ok: false, error: 'Please enter your name.' }, 400);
  if (!EMAIL.test(email)) return json({ ok: false, error: 'Please enter a valid email address.' }, 400);
  if (message.length < 10) return json({ ok: false, error: 'Please write a little more (at least 10 characters).' }, 400);

  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const ipHash = await sha256(`${env.IP_SALT ?? 'rudra-labs'}:${ip}`);

  try {
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM contact_messages WHERE ip_hash = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 hour')").bind(ipHash).first<{ n: number }>();
    if ((recent?.n ?? 0) >= 5) return json({ ok: false, error: 'Too many messages. Please try again later.' }, 429);

    await env.DB.prepare('INSERT INTO contact_messages (name, email, subject, message, ip_hash, user_agent) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(name, email, subject || null, message, ipHash, (request.headers.get('user-agent') ?? '').slice(0, 200))
      .run();
  } catch {
    return json({ ok: false, error: 'Could not store your message. Please try again later.' }, 500);
  }
  return json({ ok: true });
};

export const onRequest: PagesFunction<Env> = async () => json({ ok: false, error: 'Method not allowed.' }, 405);

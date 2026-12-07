import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import type { AppEnv, Bindings } from './types';
import { loadParticipant } from './lib/auth';
import { MAX_UPLOAD_BYTES } from './lib/constants';
import { ensureDailyProblemId, localDate } from './lib/daily';
import { ApiError, nowIso } from './lib/http';
import { pruneRateLimits } from './lib/ratelimit';
import { getSettings } from './lib/settings';
import { admin } from './routes/admin';
import { publicAssets } from './routes/assets';
import { daily } from './routes/daily';
import { insights } from './routes/insights';
import { participants } from './routes/participants';
import { problems } from './routes/problems';

const app = new Hono<AppEnv>();

function allowedOrigins(env: Bindings): string[] {
  return (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

app.use('/api/*', async (c, next) => {
  const origins = allowedOrigins(c.env);
  return cors({
    origin: (origin) => (origins.includes(origin) ? origin : null),
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Participant-Token'],
    exposeHeaders: ['Retry-After'],
    maxAge: 86400,
  })(c, next);
});

// Baseline security headers for every API response.
app.use('*', async (c, next) => {
  await next();
  const h = c.res.headers;
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('X-Frame-Options', 'DENY');
  if (!h.has('Content-Security-Policy')) h.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  if (!h.has('Cache-Control')) h.set('Cache-Control', 'no-store');
});

// Request size limits: JSON bodies are small; uploads have their own limit.
app.use('/api/*', async (c, next) => {
  if (c.req.method === 'GET' || c.req.method === 'OPTIONS') return next();
  const isUpload = c.req.path === '/api/admin/assets' && c.req.method === 'POST';
  return bodyLimit({
    maxSize: isUpload ? MAX_UPLOAD_BYTES + 64 * 1024 : 256 * 1024,
    onError: () => {
      throw new ApiError(413, 'too_large', 'The request body is too large.');
    },
  })(c, next);
});

app.use('/api/*', loadParticipant);

app.get('/api/health', async (c) => {
  const row = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM categories').first<{ n: number }>();
  return c.json({ ok: true, time: nowIso(), categories: row?.n ?? 0 });
});

app.route('/api', insights);
app.route('/api/problems', problems);
app.route('/api/participants', participants);
app.route('/api/daily', daily);
app.route('/api/assets', publicAssets);
app.route('/api/admin', admin);

app.notFound((c) => c.json({ error: { code: 'not_found', message: 'No such endpoint.' } }, 404));

app.onError((err, c) => {
  if (err instanceof ApiError) {
    const res = c.json({ error: { code: err.code, message: err.message, details: err.details } }, err.status);
    for (const [k, v] of Object.entries(err.headers ?? {})) res.headers.set(k, v);
    return res;
  }
  console.error('Unhandled error', c.req.method, c.req.path, err);
  return c.json({ error: { code: 'internal_error', message: 'Something went wrong on our side. Try again.' } }, 500);
});

export default {
  fetch: app.fetch,
  async scheduled(_controller: ScheduledController, env: Bindings, ctx: ExecutionContext) {
    ctx.waitUntil(
      (async () => {
        const settings = await getSettings(env.DB);
        const today = localDate(settings.daily_utc_offset_minutes);
        await ensureDailyProblemId(env.DB, today, today, settings, nowIso());
        await pruneRateLimits(env.DB);
      })(),
    );
  },
} satisfies ExportedHandler<Bindings>;

export { app };

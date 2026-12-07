import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { MAX_UPLOAD_BYTES } from '../lib/constants';
import { sha256Hex } from '../lib/crypto';
import { ApiError, notFound, nowIso, parseJson } from '../lib/http';
import { ASSET_KEY_RE, sniffImage, unsafeSvgReason } from '../lib/images';

// ---------------------------------------------------------------------------
// Public: serve images from R2 through the Worker (the bucket stays private).
// ---------------------------------------------------------------------------
export const publicAssets = new Hono<AppEnv>();

publicAssets.get('/*', async (c) => {
  const key = decodeURIComponent(c.req.path.replace(/^\/api\/assets\//, ''));
  if (!ASSET_KEY_RE.test(key)) throw notFound('Asset');

  const obj = await c.env.ASSETS_BUCKET.get(key);
  if (!obj) throw notFound('Asset');

  const etag = obj.httpEtag;
  const headers = new Headers({
    'Content-Type': obj.httpMetadata?.contentType ?? 'application/octet-stream',
    'Cache-Control': 'public, max-age=31536000, immutable',
    ETag: etag,
    'X-Content-Type-Options': 'nosniff',
    // Neutralises any active content if an SVG is opened directly.
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
  if (c.req.header('If-None-Match') === etag) {
    obj.body.cancel();
    return new Response(null, { status: 304, headers });
  }
  return new Response(obj.body, { headers });
});

// ---------------------------------------------------------------------------
// Admin: upload, list, update and delete
// ---------------------------------------------------------------------------
export const adminAssets = new Hono<AppEnv>();

type AssetRow = {
  id: string;
  r2_key: string;
  original_name: string;
  content_type: string;
  size_bytes: number;
  alt_text: string;
  problem_id: number | null;
  created_at: string;
};

const toView = (a: AssetRow) => ({
  ...a,
  url: `/api/assets/${a.r2_key}`,
  markdown: `![${a.alt_text.replace(/[\[\]]/g, '')}](asset://${a.r2_key})`,
});

adminAssets.post('/', async (c) => {
  const declared = Number(c.req.header('Content-Length') ?? 0);
  if (declared > MAX_UPLOAD_BYTES + 64 * 1024) {
    throw new ApiError(413, 'too_large', `Images must be ${MAX_UPLOAD_BYTES / 1024 / 1024} MB or smaller.`);
  }
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    throw new ApiError(400, 'invalid_form', 'Send the image as multipart/form-data in a field named "file".');
  }
  const file = form.get('file');
  if (!file || typeof file === 'string') throw new ApiError(400, 'missing_file', 'Attach an image in the "file" field.');
  if (file.size === 0) throw new ApiError(400, 'empty_file', 'The uploaded file is empty.');
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError(413, 'too_large', `Images must be ${MAX_UPLOAD_BYTES / 1024 / 1024} MB or smaller.`);
  }

  const alt = String(form.get('alt') ?? '')
    .trim()
    .slice(0, 300);
  const problemIdRaw = String(form.get('problem_id') ?? '').trim();
  const problemId = /^\d{1,9}$/.test(problemIdRaw) ? Number(problemIdRaw) : null;
  if (problemId !== null) {
    const exists = await c.env.DB.prepare('SELECT 1 FROM problems WHERE id = ?1').bind(problemId).first();
    if (!exists) throw new ApiError(400, 'invalid_problem', 'The problem to attach to does not exist.');
  }

  const buf = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(buf);
  if (!kind) throw new ApiError(415, 'unsupported_type', 'Upload a PNG, JPEG, GIF, WebP or SVG image.');
  if (kind.mime === 'image/svg+xml') {
    const reason = unsafeSvgReason(new TextDecoder().decode(buf));
    if (reason) throw new ApiError(415, 'unsafe_svg', `This SVG contains ${reason}, which are not allowed.`);
  }

  const id = crypto.randomUUID();
  const now = nowIso();
  const key = `uploads/${now.slice(0, 4)}/${now.slice(5, 7)}/${id}.${kind.ext}`;
  const sha = await sha256Hex(buf);
  const name = (file.name || `image.${kind.ext}`).replace(/[^\w.\- ]+/g, '_').slice(0, 255);

  await c.env.ASSETS_BUCKET.put(key, buf, {
    httpMetadata: { contentType: kind.mime, cacheControl: 'public, max-age=31536000, immutable' },
    customMetadata: { sha256: sha, originalName: name },
  });
  try {
    await c.env.DB.prepare(
      `INSERT INTO uploaded_assets (id, r2_key, original_name, content_type, size_bytes, sha256, alt_text, problem_id, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`,
    )
      .bind(id, key, name, kind.mime, buf.byteLength, sha, alt, problemId, now)
      .run();
  } catch (err) {
    await c.env.ASSETS_BUCKET.delete(key); // keep R2 and D1 consistent
    throw err;
  }
  const row = await c.env.DB.prepare('SELECT * FROM uploaded_assets WHERE id = ?1').bind(id).first<AssetRow>();
  return c.json({ asset: toView(row!) }, 201);
});

adminAssets.get('/', async (c) => {
  const problemId = c.req.query('problem_id');
  const stmt =
    problemId && /^\d+$/.test(problemId)
      ? c.env.DB.prepare('SELECT * FROM uploaded_assets WHERE problem_id = ?1 ORDER BY created_at DESC').bind(Number(problemId))
      : c.env.DB.prepare('SELECT * FROM uploaded_assets ORDER BY created_at DESC LIMIT 200');
  const { results } = await stmt.all<AssetRow>();
  return c.json({ items: results.map(toView) });
});

const patchBody = z.object({
  alt_text: z.string().trim().max(300).optional(),
  problem_id: z.number().int().positive().nullable().optional(),
});

adminAssets.patch('/:id', async (c) => {
  const id = c.req.param('id');
  const body = await parseJson(c, patchBody);
  const row = await c.env.DB.prepare('SELECT * FROM uploaded_assets WHERE id = ?1').bind(id).first<AssetRow>();
  if (!row) throw notFound('Asset');
  await c.env.DB.prepare('UPDATE uploaded_assets SET alt_text = ?2, problem_id = ?3 WHERE id = ?1')
    .bind(id, body.alt_text ?? row.alt_text, body.problem_id === undefined ? row.problem_id : body.problem_id)
    .run();
  const fresh = await c.env.DB.prepare('SELECT * FROM uploaded_assets WHERE id = ?1').bind(id).first<AssetRow>();
  return c.json({ asset: toView(fresh!) });
});

adminAssets.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare('SELECT * FROM uploaded_assets WHERE id = ?1').bind(id).first<AssetRow>();
  if (!row) throw notFound('Asset');
  if (c.req.query('force') !== '1') {
    const used = await c.env.DB.prepare(
      `SELECT id, number, title FROM problems
       WHERE instr(statement, ?1) > 0 OR instr(explanation, ?1) > 0 OR instr(COALESCE(options_json, ''), ?1) > 0 LIMIT 5`,
    )
      .bind(row.r2_key)
      .all<{ id: number; number: number | null; title: string }>();
    if (used.results.length) {
      throw new ApiError(409, 'asset_in_use', 'This image is referenced by problem text. Remove it there first or force delete.', {
        problems: used.results,
      });
    }
  }
  await c.env.ASSETS_BUCKET.delete(row.r2_key);
  await c.env.DB.prepare('DELETE FROM uploaded_assets WHERE id = ?1').bind(id).run();
  return c.json({ ok: true });
});

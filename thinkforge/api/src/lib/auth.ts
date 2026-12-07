import type { MiddlewareHandler } from 'hono';
import type { AppEnv, Bindings, ParticipantRow } from '../types';
import { ADMIN_SESSION_HOURS } from './constants';
import { b64urlToBytes, bytesToB64url, hmacSign, hmacVerify, randomToken, sha256Hex, timingSafeEqualStr } from './crypto';
import { ApiError } from './http';
import { getSettings } from './settings';

// ---------------------------------------------------------------------------
// Publisher (admin) sessions: stateless HMAC-signed bearer tokens.
// Revocation: every token embeds the current `session_epoch`; bumping the epoch
// (Sign out everywhere) invalidates all outstanding tokens.
// ---------------------------------------------------------------------------

type AdminTokenPayload = { v: 1; sub: 'publisher'; iat: number; exp: number; ep: number; n: string };

export function assertAuthConfigured(env: Bindings): { secret: string; hash: string } {
  const secret = env.SESSION_SECRET;
  const hash = env.ADMIN_PASSWORD_HASH;
  if (!secret || secret.length < 32 || !hash) {
    throw new ApiError(
      503,
      'auth_not_configured',
      'Publisher sign-in is not configured. Set ADMIN_PASSWORD_HASH and SESSION_SECRET (32+ characters).',
    );
  }
  return { secret, hash };
}

export async function issueAdminToken(secret: string, epoch: number): Promise<{ token: string; expires_at: string }> {
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + ADMIN_SESSION_HOURS * 3600;
  const payload: AdminTokenPayload = { v: 1, sub: 'publisher', iat, exp, ep: epoch, n: randomToken(8) };
  const body = bytesToB64url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await hmacSign(secret, `admin.${body}`);
  return { token: `${body}.${sig}`, expires_at: new Date(exp * 1000).toISOString() };
}

export async function verifyAdminToken(secret: string, token: string, epoch: number): Promise<AdminTokenPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts as [string, string];
  if (!(await hmacVerify(secret, `admin.${body}`, sig))) return null;
  let payload: AdminTokenPayload;
  try {
    payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(body)));
  } catch {
    return null;
  }
  if (payload.v !== 1 || payload.sub !== 'publisher') return null;
  if (payload.exp <= Math.floor(Date.now() / 1000)) return null;
  if (payload.ep !== epoch) return null;
  return payload;
}

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const { secret } = assertAuthConfigured(c.env);
  const header = c.req.header('Authorization') ?? '';
  const match = /^Bearer\s+([A-Za-z0-9_\-.]+)$/.exec(header);
  if (!match) throw new ApiError(401, 'unauthorized', 'Publisher sign-in required.');
  const settings = await getSettings(c.env.DB);
  const payload = await verifyAdminToken(secret, match[1]!, settings.session_epoch);
  if (!payload) throw new ApiError(401, 'unauthorized', 'Your session has expired. Sign in again.');
  await next();
};

// ---------------------------------------------------------------------------
// Anonymous participants: header `X-Participant-Token: <uuid>.<secret>`
// ---------------------------------------------------------------------------

const TOKEN_RE = /^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.([A-Za-z0-9_-]{32,64})$/;

export async function resolveParticipant(db: D1Database, header: string | undefined): Promise<ParticipantRow | null> {
  if (!header) return null;
  const m = TOKEN_RE.exec(header.trim());
  if (!m) return null;
  const row = await db.prepare('SELECT * FROM anonymous_participants WHERE id = ?1').bind(m[1]).first<ParticipantRow>();
  if (!row) return null;
  const hash = await sha256Hex(m[2]!);
  return timingSafeEqualStr(hash, row.token_hash) ? row : null;
}

/** Loads the participant (if a valid token is supplied) into c.var.participant. */
export const loadParticipant: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('participant', await resolveParticipant(c.env.DB, c.req.header('X-Participant-Token')));
  await next();
};

export function requireParticipant(p: ParticipantRow | null): ParticipantRow {
  if (!p) {
    throw new ApiError(401, 'participant_required', 'A browser identity is required. Create one with POST /api/participants.');
  }
  return p;
}

const NAMES = [
  'Noether',
  'Euler',
  'Gauss',
  'Ramanujan',
  'Turing',
  'Lovelace',
  'Hilbert',
  'Riemann',
  'Galois',
  'Fermat',
  'Kepler',
  'Curie',
  'Hypatia',
  'Cantor',
  'Godel',
  'Erdos',
  'Shannon',
  'Leibniz',
  'Pascal',
  'Laplace',
  'Fourier',
  'Maxwell',
  'Feynman',
  'Dirac',
  'Banach',
  'Kolmogorov',
  'Bernoulli',
  'Lagrange',
  'Hamilton',
  'Brahmagupta',
  'Aryabhata',
  'AlKhwarizmi',
  'Mirzakhani',
  'Germain',
  'Kovalevskaya',
  'Poincare',
  'Cauchy',
  'Abel',
  'Jacobi',
  'Hopper',
];

export function generateHandle(): string {
  const bytes = new Uint32Array(2);
  crypto.getRandomValues(bytes);
  const name = NAMES[bytes[0]! % NAMES.length]!;
  const num = String(bytes[1]! % 10000).padStart(4, '0');
  return `${name}-${num}`;
}

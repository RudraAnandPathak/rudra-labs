import { json } from '../_lib/celestrak.js';

export async function onRequestGet({ env }) {
  return json({
    ok: true,
    service: 'orbitwatch',
    kv: Boolean(env.ORBIT_KV),
    ai: Boolean(env.GEMINI_API_KEY),
    time: new Date().toISOString(),
  }, 200, { 'cache-control': 'no-store' });
}

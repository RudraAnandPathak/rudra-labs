import { DEFAULT_MODEL, json, type Env } from '../_shared';
export const onRequestGet: PagesFunction<Env> = async ({ env }) => json({ ok: true, ai: Boolean(env.GEMINI_API_KEY), model: env.GEMINI_MODEL || DEFAULT_MODEL });

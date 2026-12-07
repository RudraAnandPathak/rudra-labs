import { json, type Env } from "../../server/http";
import { DEFAULT_MODEL } from "../../server/assistant";
export const onRequestGet: PagesFunction<Env> = async ({ env }) => json({ ok: true, service: "neuroscope", assistant: { modelConfigured: !!env.GEMINI_API_KEY, provider: "Google Gemini", model: env.GEMINI_API_KEY ? env.GEMINI_MODEL || DEFAULT_MODEL : null }, liveLookup: { openalexKey: !!env.OPENALEX_API_KEY } });

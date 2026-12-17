// Gemini REST client for Disha.
// The key lives only in the GEMINI_API_KEY secret and never reaches the browser.
// Model is configurable (GEMINI_MODEL); on quota/availability errors we fall back to a lighter model.

const DEFAULT_API = "https://generativelanguage.googleapis.com/v1beta/models";

export async function geminiJson(env, { system, prompt, temperature = 0.4, maxOutputTokens = 8192 }) {
  if (!env.GEMINI_API_KEY) {
    return { ok: false, error: "AI is not configured yet (GEMINI_API_KEY missing)." };
  }
  const primary = env.GEMINI_MODEL || "gemini-flash-latest";
  const fallback = env.GEMINI_FALLBACK_MODEL || "gemini-flash-lite-latest";
  const models = primary === fallback ? [primary] : [primary, fallback];

  // GEMINI_API_BASE is only for local testing against a mock server.
  const API = env.GEMINI_API_BASE || DEFAULT_API;
  let lastError = "Unknown error";
  for (const model of models) {
    try {
      const res = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature, maxOutputTokens, responseMimeType: "application/json" },
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        lastError = `Gemini ${res.status}: ${body.slice(0, 300)}`;
        // 429 quota, 404 model not found, 5xx: try the fallback model.
        if (res.status === 429 || res.status === 404 || res.status >= 500) continue;
        break;
      }
      const data = await res.json();
      const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
      const parsed = parseJsonLoose(text);
      if (!parsed) {
        lastError = "AI returned an unreadable answer.";
        continue;
      }
      return { ok: true, model, data: parsed };
    } catch (e) {
      lastError = String(e?.message || e);
    }
  }
  return { ok: false, error: lastError };
}

export function parseJsonLoose(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {}
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(text.slice(start, end + 1));
    } catch {}
  }
  return null;
}

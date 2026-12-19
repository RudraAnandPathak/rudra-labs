// Usage tracking with Cloudflare Workers Analytics Engine (free: 100k data points/day).
// Stores no personal data: event name, section, country code and path only.

export const EVENTS = new Set([
  "page_view",
  "new_visitor",
  "subject_open",
  "blueprint_view",
  "likely_request",
  "plan_generate",
  "plan_print",
  "ai_plan_ok",
  "ai_plan_fail",
  "ai_likely_ok",
  "ai_likely_cached",
  "ai_likely_fail",
  "india_jee_predict",
  "india_neet_predict",
  "india_jee_report",
  "india_neet_report",
  "ai_india_ok",
  "ai_india_fail",
  "abroad_chances",
  "abroad_report",
  "essay_graded",
  "ai_essay_fail",
  "hook_tested",
  "activities_rated",
]);

export const SECTIONS = new Set(["home", "boards", "india", "abroad", "admin", "other"]);

export function track(env, request, event, section = "other", path = "") {
  try {
    if (!env.EVENTS || !EVENTS.has(event)) return;
    const country = request.cf?.country || "XX";
    env.EVENTS.writeDataPoint({
      blobs: [event, SECTIONS.has(section) ? section : "other", country, String(path).slice(0, 120)],
      doubles: [1],
      indexes: [event],
    });
  } catch {
    // Tracking must never break the site.
  }
}

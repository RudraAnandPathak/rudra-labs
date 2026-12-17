// Shared helpers: anonymous usage counting + small DOM utilities.

export const BRAND = "Disha";

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
export { store };

/** Counts an event. Sends no personal data: only the event name, section and path. */
export function track(e, s = "other", p = location.pathname) {
  try {
    const body = JSON.stringify({ e, s, p });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    else fetch("/api/track", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
  } catch {}
}

export function trackVisit(section) {
  if (!store.get("disha_seen")) {
    store.set("disha_seen", "1");
    track("new_visitor", section);
  }
  track("page_view", section);
}

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

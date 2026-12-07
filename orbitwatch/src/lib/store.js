// Tiny wrapper around localStorage: it can be unavailable (private mode, embedded views).
export const store = {
  get(key) {
    try { const v = localStorage.getItem(`orbitwatch:${key}`); return v ? JSON.parse(v) : null; } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(`orbitwatch:${key}`, JSON.stringify(value)); } catch { /* ignore */ }
  },
};

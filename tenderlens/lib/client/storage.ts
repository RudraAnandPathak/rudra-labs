/** Small wrappers around localStorage. Every call is guarded: storage can be blocked, full or empty, and the app must still work. */
export function lsGet(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } }
export function lsSet(key: string, value: string): boolean { try { localStorage.setItem(key, value); return true; } catch { return false; } }
export function lsDel(key: string) { try { localStorage.removeItem(key); } catch { /* ignore */ } }

const KEY = "tenderlens.workspace.v1";
const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

let memoryKey: string | null = null;
/** The workspace key is created in the browser (256 random bits) and never leaves it except in the x-workspace-key header. */
export function workspaceKey(): string {
  const saved = lsGet(KEY);
  if (saved && /^[A-Za-z0-9_-]{32,128}$/.test(saved)) return saved;
  if (memoryKey) return memoryKey;
  const k = b64url(crypto.getRandomValues(new Uint8Array(32)));
  if (!lsSet(KEY, k)) memoryKey = k;
  return k;
}
export const storageWorks = () => { try { localStorage.setItem("tl.t", "1"); localStorage.removeItem("tl.t"); return true; } catch { return false; } };
export function resetWorkspaceKey() { lsDel(KEY); memoryKey = null; }

export type Theme = "dark" | "light";
export const getTheme = (): Theme => (lsGet("tenderlens.theme") === "light" ? "light" : "dark");
export function setTheme(t: Theme) { lsSet("tenderlens.theme", t); document.documentElement.dataset.theme = t; }

export interface Prefs { aiEnabled: boolean; aiConsent: boolean; reducedMotion3d: boolean }
export const DEFAULT_PREFS: Prefs = { aiEnabled: true, aiConsent: false, reducedMotion3d: false };
export function getPrefs(): Prefs { try { return { ...DEFAULT_PREFS, ...JSON.parse(lsGet("tenderlens.prefs") ?? "{}") }; } catch { return DEFAULT_PREFS; } }
export const setPrefs = (p: Prefs) => lsSet("tenderlens.prefs", JSON.stringify(p));

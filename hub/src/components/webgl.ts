import { useSyncExternalStore } from 'react';

/** True when the browser can create a WebGL context. Client only. */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

let cached: boolean | undefined;
const noop = () => () => {};
const snapshot = () => (cached ??= hasWebGL());

/** null during server render and hydration, then true/false. */
export function useWebGL(): boolean | null {
  return useSyncExternalStore<boolean | null>(noop, snapshot, () => null);
}

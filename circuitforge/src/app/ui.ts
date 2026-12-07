import { create } from 'zustand';

interface UiState {
  sidebarCollapsed: boolean;
  newProjectOpen: boolean;
  shortcutsOpen: boolean;
  /** Component the library should focus when opened from elsewhere. */
  libraryFocus: string | null;
  set: (p: Partial<Omit<UiState, 'set'>>) => void;
}
export const useUi = create<UiState>((set) => ({
  sidebarCollapsed: typeof window !== 'undefined' && window.innerWidth < 900, newProjectOpen: false, shortcutsOpen: false, libraryFocus: null,
  set: (p) => set(p),
}));

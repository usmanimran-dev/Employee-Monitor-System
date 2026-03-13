import { create } from 'zustand';

export const useThemeStore = create((set) => ({
  mode: localStorage.getItem('ww_theme') || 'dark',
  toggle: () =>
    set((s) => {
      const next = s.mode === 'dark' ? 'light' : 'dark';
      localStorage.setItem('ww_theme', next);
      document.documentElement.setAttribute('data-theme', next);
      return { mode: next };
    }),
}));

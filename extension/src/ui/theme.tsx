import { settings } from '../platform';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type ThemeChoice = 'light' | 'dark' | 'system';
type ThemeState = {
  theme: ThemeChoice;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: ThemeChoice) => void;
};
const KEY = 'theme';
const ThemeContext = createContext<ThemeState>({
  theme: 'system',
  resolvedTheme: 'light',
  setTheme: () => {},
});
const media = () => matchMedia('(prefers-color-scheme: dark)');
const resolve = (theme: ThemeChoice) =>
  theme === 'system' ? (media().matches ? 'dark' : 'light') : theme;

/**
 * Light/dark/system theme shared by every extension page. The choice lives in
 * shared settings (chrome.storage.local, or localStorage in the web editor) so open pages stay in
 * sync; `.dark` on <html> drives tokens.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setChoice] = useState<ThemeChoice>('system');
  const [resolvedTheme, setResolved] = useState<'light' | 'dark'>(() => resolve('system'));
  useEffect(() => {
    void settings
      .get([KEY])
      .then((stored) => {
        const value = stored[KEY];
        if (value === 'light' || value === 'dark' || value === 'system') setChoice(value);
      })
      .catch(() => {});
    return settings.onChanged((changes) => {
      const value = changes[KEY]?.newValue;
      if (value === 'light' || value === 'dark' || value === 'system') setChoice(value);
    });
  }, []);
  useEffect(() => {
    const apply = () => {
      const next = resolve(theme);
      setResolved(next);
      document.documentElement.classList.toggle('dark', next === 'dark');
      document.documentElement.style.colorScheme = next;
    };
    apply();
    const query = media();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [theme]);
  const setTheme = useCallback((next: ThemeChoice) => {
    setChoice(next);
    void settings.set({ [KEY]: next }).catch(() => {});
  }, []);
  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
export const useTheme = () => useContext(ThemeContext);

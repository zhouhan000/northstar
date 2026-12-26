import { useCallback, useEffect, useState } from 'react';
import {
  applyTheme,
  readThemePreference,
  writeThemePreference,
  type ThemeMode,
} from '@/data/storage';

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(() =>
    readThemePreference(),
  );

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((mode: ThemeMode) => {
    writeThemePreference(mode);
    applyTheme(mode);
    setThemeState(mode);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((current) => {
      const next: ThemeMode = current === 'dark' ? 'light' : 'dark';
      writeThemePreference(next);
      applyTheme(next);
      return next;
    });
  }, []);

  return { theme, setTheme, toggleTheme };
}

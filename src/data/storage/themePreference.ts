export type ThemeMode = 'light' | 'dark';

type ThemeStorage = Pick<Storage, 'getItem' | 'setItem'>;

export const THEME_STORAGE_KEY = 'northstar:v1:theme';

export const THEME_META_COLOR: Record<ThemeMode, string> = {
  light: '#F8F7F3',
  dark: '#171615',
};

export function createThemePreference(readStorage: () => ThemeStorage) {
  return {
    read(): ThemeMode {
      try {
        const stored = readStorage().getItem(THEME_STORAGE_KEY);
        if (stored === 'dark' || stored === 'light') return stored;
      } catch {
        // Blocked browser storage falls back to default light theme.
      }
      return 'light';
    },
    write(mode: ThemeMode): void {
      try {
        readStorage().setItem(THEME_STORAGE_KEY, mode);
      } catch {
        // Ignore storage write errors in restricted browsing modes.
      }
    },
  };
}

const browserThemePreference = createThemePreference(() => window.localStorage);

export function readThemePreference(): ThemeMode {
  return browserThemePreference.read();
}

export function writeThemePreference(mode: ThemeMode): void {
  browserThemePreference.write(mode);
}

export function applyTheme(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = mode;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_META_COLOR[mode]);
}

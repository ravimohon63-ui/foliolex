import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_READER_PREFERENCES,
  type ReaderPreferences,
  type ThemeMode,
} from '../design-system/tokens';
import { playStampClick } from '../utils/sound';

const THEME_STORAGE_KEY = 'folio:theme:v1';
const PREFS_STORAGE_KEY = 'folio:reader-prefs:v1';

export interface ThemeToggleOrigin {
  x: number;
  y: number;
}

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: (origin?: ThemeToggleOrigin) => void;
  readerPrefs: ReaderPreferences;
  updateReaderPrefs: (patch: Partial<ReaderPreferences>) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') {
    return 'light';
  }
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function resolveInitialReaderPrefs(): ReaderPreferences {
  if (typeof window === 'undefined') {
    return DEFAULT_READER_PREFERENCES;
  }
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_READER_PREFERENCES;
    }
    const parsed = JSON.parse(raw) as Partial<ReaderPreferences>;
    return {
      font: parsed.font === 'sans' || parsed.font === 'serif' ? parsed.font : 'serif',
      size:
        parsed.size === 'sm' || parsed.size === 'md' || parsed.size === 'lg'
          ? parsed.size
          : 'md',
      leading:
        parsed.leading === 'compact' ||
        parsed.leading === 'normal' ||
        parsed.leading === 'relaxed'
          ? parsed.leading
          : 'normal',
    };
  } catch {
    return DEFAULT_READER_PREFERENCES;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(resolveInitialTheme);
  const [readerPrefs, setReaderPrefs] = useState<ReaderPreferences>(
    resolveInitialReaderPrefs,
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#14100B' : '#F3ECDC');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback((origin?: ThemeToggleOrigin) => {
    playStampClick();

    if (typeof document === 'undefined' || typeof window === 'undefined') {
      setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));
      return;
    }

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };

    if (reducedMotion || typeof doc.startViewTransition !== 'function') {
      setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));
      return;
    }

    const x = origin?.x ?? window.innerWidth - 44;
    const y = origin?.y ?? 28;
    const maxR = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    const root = document.documentElement;
    root.style.setProperty('--vt-x', `${Math.round(x)}px`);
    root.style.setProperty('--vt-y', `${Math.round(y)}px`);
    root.style.setProperty('--vt-r', `${Math.ceil(maxR)}px`);
    root.setAttribute('data-vt-theme', 'true');

    const nextTheme: ThemeMode = theme === 'light' ? 'dark' : 'light';
    const vt = doc.startViewTransition(() => {
      root.setAttribute('data-theme', nextTheme);
      setThemeState(nextTheme);
    });

    Promise.resolve(vt.finished)
      .catch(() => undefined)
      .finally(() => {
        root.removeAttribute('data-vt-theme');
      });
  }, [theme]);

  const updateReaderPrefs = useCallback((patch: Partial<ReaderPreferences>) => {
    setReaderPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        readerPrefs,
        updateReaderPrefs,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}

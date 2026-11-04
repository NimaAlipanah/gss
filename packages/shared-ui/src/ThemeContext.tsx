import { createContext, useContext, useState, useMemo, type ReactNode } from 'react';
import { ThemeProvider as MUIThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { getTheme } from './theme.js';


export type ThemeMode = 'light' | 'dark';

export interface ThemeContextValue {
  mode: ThemeMode;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = 'themeMode';

export function useThemeMode(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useThemeMode must be used within ThemeProvider from @integrated-systems/shared-ui');
  }
  return context;
}

export interface ThemeProviderProps {
  children: ReactNode;
  /** کلید localStorage برای ذخیرهٔ تم (پیش‌فرض: themeMode) */
  storageKey?: string;
  /** تم اولیه وقتی مقدار ذخیره‌شده وجود ندارد (پیش‌فرض: light) */
  defaultMode?: ThemeMode;
}

export function ThemeProvider({ children, storageKey = STORAGE_KEY, defaultMode = 'light' }: ThemeProviderProps) {
  const [mode, setMode] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return defaultMode;
    const saved = localStorage.getItem(storageKey);
    return saved === 'light' || saved === 'dark' ? saved : defaultMode;
  });

  const toggleMode = () => {
    setMode((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      localStorage.setItem(storageKey, next);
      return next;
    });
  };

  const theme = useMemo(() => getTheme(mode), [mode]);
  const value = useMemo(() => ({ mode, toggleMode }), [mode]);

  return (
    <ThemeContext.Provider value={value}>
      <MUIThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MUIThemeProvider>
    </ThemeContext.Provider>
  );
}

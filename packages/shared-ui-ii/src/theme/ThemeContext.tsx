import { createContext, useContext, useState, useMemo, ReactNode } from 'react'
import { ThemeProvider as MUIThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { getTheme } from './theme'

export type ThemeMode = 'light' | 'dark'

export interface ThemeContextType {
  mode: ThemeMode
  toggleMode: () => void
}

const ThemeContext = createContext<ThemeContextType | null>(null)

export const useThemeMode = () => {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useThemeMode must be used within ThemeProvider')
  }
  return context
}

/** وقتی داخل میکروفرانت لود شده‌اید ممکن است ThemeProvider از host بیاید؛ اگر نبود خطا نده و مقدار پیش‌فرض برگردان. */
export const useThemeModeSafe = (): ThemeContextType => {
  const context = useContext(ThemeContext)
  if (context) return context
  return {
    mode: 'dark',
    toggleMode: () => {
      const next = (localStorage.getItem('themeMode') === 'light') ? 'dark' : 'light'
      localStorage.setItem('themeMode', next)
      window.dispatchEvent(new StorageEvent('storage', { key: 'themeMode', newValue: next }))
    },
  }
}

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [mode, setMode] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'dark'
    const savedMode = localStorage.getItem('themeMode')
    return (savedMode === 'light' || savedMode === 'dark') ? savedMode : 'dark'
  })

  const toggleMode = () => {
    const newMode = mode === 'light' ? 'dark' : 'light'
    setMode(newMode)
    localStorage.setItem('themeMode', newMode)
  }

  const theme = useMemo(() => getTheme(mode), [mode])

  return (
    <ThemeContext.Provider value={{ mode, toggleMode }}>
      <MUIThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MUIThemeProvider>
    </ThemeContext.Provider>
  )
}

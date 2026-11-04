import { createTheme } from '@mui/material/styles';

const fontFamily = '"Vazirmatn", "Roboto", sans-serif';

export function getTheme(mode: 'light' | 'dark' = 'light') {
  return createTheme({
    direction: 'rtl',
    palette: {
      mode,
      primary: {
        main: mode === 'light' ? '#0284c7' : '#0ea5e9',
        dark: mode === 'light' ? '#0369a1' : '#0284c7',
        light: mode === 'light' ? '#38bdf8' : '#7dd3fc',
      },
      success: { main: mode === 'light' ? '#16a34a' : '#22c55e' },
      warning: { main: mode === 'light' ? '#d97706' : '#f59e0b' },
      error: { main: mode === 'light' ? '#dc2626' : '#ef4444' },
      background: {
        default: mode === 'light' ? '#f8fafc' : '#0f172a',
        paper: mode === 'light' ? '#ffffff' : '#1e293b',
      },
      text: {
        primary: mode === 'light' ? 'rgba(0,0,0,0.87)' : '#f1f5f9',
        secondary: mode === 'light' ? 'rgba(0,0,0,0.6)' : '#94a3b8',
        disabled: mode === 'light' ? 'rgba(0,0,0,0.38)' : '#475569',
      },
      divider: mode === 'light' ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)',
    },
    typography: {
      fontFamily,
      h4: { fontSize: '2rem', fontWeight: 700 },
      h5: { fontSize: '1.5rem', fontWeight: 700 },
      h6: { fontSize: '1.25rem', fontWeight: 600 },
      body1: { fontSize: '1rem', fontWeight: 400 },
      body2: { fontSize: '0.875rem', fontWeight: 400 },
      caption: { fontSize: '0.75rem', fontWeight: 400 },
    },
    shape: { borderRadius: 8 },
    components: {
      MuiButton: {
        styleOverrides: {
          root: { textTransform: 'none', fontWeight: 600 },
          contained: { borderRadius: 6 },
          outlined: { borderRadius: 6 },
        },
      },
      MuiPaper: {
        styleOverrides: { root: { borderRadius: 8 } },
      },
      MuiTextField: {
        styleOverrides: {
          root: { '& .MuiOutlinedInput-root': { borderRadius: 6 } },
        },
      },
    },
  });
}

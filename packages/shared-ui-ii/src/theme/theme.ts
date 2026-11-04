import { createTheme, Theme } from '@mui/material/styles'

const fontFamily = '"Vazirmatn", "Roboto", sans-serif'

const SKY_DARK = {
  main: '#0ea5e9',
  light: '#7dd3fc',
  dark: '#0284c7',
}

const SKY_LIGHT = {
  main: '#0284c7',
  light: '#38bdf8',
  dark: '#0369a1',
}

const SKY = (mode: 'light' | 'dark') => (mode === 'light' ? SKY_LIGHT : SKY_DARK)

export const getTheme = (mode: 'light' | 'dark' = 'dark'): Theme => {
  const sky = SKY(mode)
  return createTheme({
    direction: 'rtl',
    palette: {
      mode,
      primary: {
        main: sky.main,
        light: sky.light,
        dark: sky.dark,
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: mode === 'light' ? '#475569' : '#94A3B8',
        light: mode === 'light' ? '#64748B' : '#CBD5E1',
        dark: mode === 'light' ? '#334155' : '#64748B',
      },
      success: {
        main: mode === 'light' ? '#16a34a' : '#22c55e',
        light: '#34D399',
        dark: '#059669',
        contrastText: '#FFFFFF',
      },
      error: {
        main: mode === 'light' ? '#dc2626' : '#ef4444',
        light: '#F87171',
        dark: '#DC2626',
        contrastText: '#FFFFFF',
      },
      warning: {
        main: mode === 'light' ? '#d97706' : '#f59e0b',
        light: '#FBBF24',
        dark: '#D97706',
      },
      info: {
        main: '#3B82F6',
        light: '#60A5FA',
        dark: '#2563EB',
      },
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
      h1: { fontWeight: 700 },
      h2: { fontWeight: 700 },
      h3: { fontWeight: 600 },
      h4: { fontSize: '2rem', fontWeight: 700 },
      h5: { fontSize: '1.5rem', fontWeight: 700 },
      h6: { fontSize: '1.25rem', fontWeight: 600 },
      body1: { fontSize: '1rem', fontWeight: 400 },
      body2: { fontSize: '0.875rem', fontWeight: 400 },
      caption: { fontSize: '0.75rem', fontWeight: 400 },
    },
    shape: {
      borderRadius: 8,
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            fontFamily,
            scrollbarColor: mode === 'light' ? `${sky.main} #F8FAFC` : `${sky.main} #0F172A`,
            '&::-webkit-scrollbar, & *::-webkit-scrollbar': { width: 8 },
            '&::-webkit-scrollbar-thumb, & *::-webkit-scrollbar-thumb': {
              borderRadius: 8,
              backgroundColor: sky.main,
            },
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            boxShadow: mode === 'light'
              ? '0 1px 3px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.04)'
              : '0 1px 3px rgba(0,0,0,0.4), 0 4px 12px rgba(0,0,0,0.2)',
            border: mode === 'light' ? '1px solid #E2E8F0' : '1px solid rgba(255,255,255,0.08)',
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            backgroundImage: 'none',
            border: mode === 'light' ? '1px solid #E2E8F0' : '1px solid rgba(255,255,255,0.08)',
            boxShadow: mode === 'light'
              ? '0 1px 3px rgba(0,0,0,0.06)'
              : '0 1px 3px rgba(0,0,0,0.3)',
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: { textTransform: 'none', fontWeight: 600, borderRadius: 6 },
          contained: { borderRadius: 6 },
          outlined: { borderRadius: 6 },
          startIcon: {
            display: 'inherit',
            marginRight: 0,
            marginLeft: 6,
          },
          containedPrimary: {
            backgroundColor: sky.main,
            color: '#FFFFFF',
            '&:hover': { backgroundColor: mode === 'light' ? sky.dark : sky.light },
          },
          containedSuccess: {
            color: '#FFFFFF',
            '&:hover': { backgroundColor: mode === 'dark' ? '#059669' : undefined },
          },
          containedError: {
            color: '#FFFFFF',
            '&:hover': { backgroundColor: mode === 'dark' ? '#DC2626' : undefined },
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
          },
        },
      },
      MuiTabs: {
        styleOverrides: {
          indicator: {
            backgroundColor: sky.main,
            height: 3,
          },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: 6,
            '&.Mui-selected': {
              backgroundColor: mode === 'light' ? 'rgba(2, 132, 199, 0.12)' : 'rgba(14, 165, 233, 0.15)',
            },
          },
        },
      },
      MuiInputBase: {
        styleOverrides: {
          root: { fontFamily, margin: '6px 0', '& .MuiSelect-select': { textAlign: 'right' } },
          input: {
            fontFamily,
            textAlign: 'right',
            '&::placeholder': { textAlign: 'right', opacity: 1 },
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          notchedOutline: ({ theme }) => (theme.direction === 'rtl' ? { textAlign: 'right' } : {}),
          input: {
            textAlign: 'right',
            paddingLeft: 8,
            paddingRight: 14,
            fontFamily: 'inherit',
            '&::placeholder': { textAlign: 'right' },
          },
          root: {
            borderRadius: 6,
            '& .MuiInputLabel-root': {
              textAlign: 'right',
              right: 26,
              left: 'auto',
              transformOrigin: 'top right',
            },
            '& .MuiInputLabel-shrink': { transformOrigin: 'top right' },
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: mode === 'light' ? '#CBD5E1' : 'rgba(255,255,255,0.15)',
            },
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: mode === 'light' ? '#94A3B8' : sky.main,
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderColor: sky.main,
              borderWidth: 2,
            },
          },
        },
      },
      MuiFilledInput: {
        styleOverrides: {
          input: {
            textAlign: 'right',
            fontFamily: 'inherit',
            '&::placeholder': { textAlign: 'right' },
          },
        },
      },
      MuiInput: {
        styleOverrides: {
          input: {
            textAlign: 'right',
            fontFamily: 'inherit',
            '&::placeholder': { textAlign: 'right' },
          },
        },
      },
      MuiInputLabel: {
        styleOverrides: {
          root: ({ theme }) => (theme.direction === 'rtl' ? { textAlign: 'right', right: 28, top: 4, left: 'auto', transformOrigin: 'top right' } : {}),
          outlined: ({ theme }) => (theme.direction === 'rtl' ? { '&.MuiInputLabel-shrink': { transformOrigin: 'top right' } } : {}),
        },
      },
      MuiFormHelperText: {
        styleOverrides: {
          root: ({ theme }) => (theme.direction === 'rtl' ? { textAlign: 'right' } : {}),
        },
      },
      MuiSelect: {
        styleOverrides: {
          select: { textAlign: 'right' },
          icon: ({ theme }) => (theme.direction === 'rtl' ? { right: 'auto', left: 7 } : {}),
          iconOutlined: ({ theme }) => (theme.direction === 'rtl' ? { right: 'auto', left: 7 } : {}),
        },
      },
      MuiTextField: {
        styleOverrides: {
          root: { margin: '6px 0', '& .MuiOutlinedInput-root': { borderRadius: 6 } },
        },
      },
      MuiTable: {
        styleOverrides: {
          root: {
            '& .MuiTableCell-head': {
              fontWeight: 600,
              fontSize: '0.875rem',
            },
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            '&:hover': {
              backgroundColor: mode === 'light' ? 'rgba(2, 132, 199, 0.04)' : 'rgba(14, 165, 233, 0.06)',
            },
          },
        },
      },
      MuiSwitch: {
        styleOverrides: {
          root: {
            '& .MuiSwitch-switchBase.Mui-checked': {
              color: sky.main,
            },
            '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': {
              backgroundColor: sky.main,
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 8,
            margin: 8,
            maxWidth: 'calc(100% - 16px)',
            '@media (max-width: 600px)': {
              margin: 8,
              maxWidth: 'calc(100% - 16px)',
              width: 'calc(100% - 16px)',
            },
          },
        },
      },
      MuiTypography: {
        styleOverrides: {
          root: ({ theme }) => (theme.direction === 'rtl' ? { textAlign: 'right' } : {}),
        },
      },
      MuiListItemText: {
        styleOverrides: {
          root: ({ theme }) => (theme.direction === 'rtl' ? { textAlign: 'right' } : {}),
          primary: ({ theme }) => (theme.direction === 'rtl' ? { textAlign: 'right' } : {}),
          secondary: ({ theme }) => (theme.direction === 'rtl' ? { textAlign: 'right' } : {}),
        },
      },
      MuiTableContainer: {
        styleOverrides: {
          root: {
            borderRadius: 6,
          },
        },
      },
    },
  })
}

export default getTheme

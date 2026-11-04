import { createTheme } from '@mui/material/styles';

const fontFamily = '"Vazirmatn", "Roboto", sans-serif';

/** Portaled overlays (Select menu, Autocomplete, Tooltip) must sit above hosts that raise `Dialog`/`Modal` z-index (e.g. inspector panels). */
const PORTAL_POPOVER_Z_INDEX = 14_000;

export function getTheme(mode: 'light' | 'dark') {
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
        disabled: mode === 'light' ? 'rgba(0,0,0,0.38)' : '#5e6e86',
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
      MuiCssBaseline: {
        styleOverrides: {
          '@global': {
            'pre, code': { direction: 'ltr', textAlign: 'left' },
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: { textTransform: 'none', fontWeight: 600 },
          contained: { borderRadius: 6 },
          outlined: { borderRadius: 6 },
          startIcon: ({ theme }) =>
            theme.direction === 'rtl'
              ? { marginLeft: 8, marginRight: -4 }
              : {},
        },
      },
      MuiTab: {
        styleOverrides: {
          iconWrapper: ({ theme }) =>
            theme.direction === 'rtl'
              ? { marginLeft: 8, marginRight: 0 }
              : {},
        },
      },
      MuiPaper: {
        styleOverrides: { root: { borderRadius: 8 } },
      },
      MuiInputBase: {
        styleOverrides: {
          root: { fontFamily, margin: '6px 0' },
          input: { fontFamily },
        },
      },
      MuiInputLabel: {
        styleOverrides: {
          root: ({ theme }) => (theme.direction === 'rtl' ? { textAlign: 'right', right: 28, top: 4, left: 'auto', transformOrigin: 'top right' } : {}),
          outlined: ({ theme }) => (theme.direction === 'rtl' ? { '&.MuiInputLabel-shrink': { transformOrigin: 'top right' } } : {}),
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          notchedOutline: ({ theme }) => (theme.direction === 'rtl' ? { textAlign: 'right' } : {}),
          input: ({ theme }) =>
            theme.direction === 'rtl'
              ? {
                '&.MuiInputBase-inputAdornedEnd': { paddingLeft: 14, paddingRight: 14 },
                '&.MuiInputBase-inputAdornedStart': { paddingRight: 14, paddingLeft: 14 },
              }
              : {},
        },
      },
      MuiFormHelperText: {
        styleOverrides: {
          root: ({ theme }) => (theme.direction === 'rtl' ? { textAlign: 'right' } : {}),
        },
      },
      MuiSelect: {
        styleOverrides: {
          icon: ({ theme }) => (theme.direction === 'rtl' ? { right: 'auto', left: 7 } : {}),
          iconOutlined: ({ theme }) => (theme.direction === 'rtl' ? { right: 'auto', left: 7 } : {}),
        },
      },
      MuiAutocomplete: {
        styleOverrides: {
          root: ({ theme }) =>
            theme.direction === 'rtl'
              ? {
                '& .MuiInputBase-root': { position: 'relative' },
                '& .MuiAutocomplete-endAdornment': {
                  position: 'absolute',
                  right: 'auto',
                  left: 0,
                  top: '50%',
                  transform: 'translateY(-50%)',
                },
                '& .MuiInputBase-input': {
                  paddingRight: 14,
                  paddingLeft: 40,
                },
                '& .MuiOutlinedInput-root': {
                  paddingRight: 14,
                  paddingLeft: 40,
                },
                '&.MuiAutocomplete-hasPopupIcon .MuiOutlinedInput-root': {
                  paddingRight: 14,
                  paddingLeft: 40,
                },
                '&.MuiAutocomplete-hasClearIcon .MuiOutlinedInput-root': {
                  paddingRight: 14,
                  paddingLeft: 40,
                },
                '&.MuiAutocomplete-hasPopupIcon.MuiAutocomplete-hasClearIcon .MuiOutlinedInput-root': {
                  paddingRight: 14,
                  paddingLeft: 65,
                },
                '& .MuiOutlinedInput-root .MuiAutocomplete-endAdornment': {
                  right: 'auto',
                  left: 9,
                },
              }
              : {},
        },
      },
      MuiInputAdornment: {
        styleOverrides: {
          root: ({ theme }) =>
            theme.direction === 'rtl'
              ? {
                '&.MuiInputAdornment-positionEnd': { marginLeft: 8, marginRight: 0 },
                '&.MuiInputAdornment-positionStart': { marginRight: 8, marginLeft: 0 },
              }
              : {},
        },
      },
      MuiTextField: {
        styleOverrides: {
          root: { margin: '6px 0', '& .MuiOutlinedInput-root': { borderRadius: 6 } },
        },
      },
      MuiDialog: {
        styleOverrides: { paper: { borderRadius: 8 } },
      },
      MuiPopover: {
        styleOverrides: {
          root: { zIndex: PORTAL_POPOVER_Z_INDEX },
        },
      },
      MuiPopper: {
        styleOverrides: {
          root: { zIndex: PORTAL_POPOVER_Z_INDEX },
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
    },
  });
}

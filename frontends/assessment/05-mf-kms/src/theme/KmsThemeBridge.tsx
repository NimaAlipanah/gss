import { useMemo, type ReactNode } from "react";
import { createTheme, ThemeProvider, useTheme } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import {
  BG_CANVAS,
  BG_SURFACE,
  BORDER_HAIRLINE,
  BRAND_HOVER,
  BRAND_PRIMARY,
  BRAND_SOFT,
  TEXT_MUTED,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
  kmsCssVars,
} from "./kmsColors";

/** Nested MUI theme: cobalt brand + slate text over shared-ui ThemeProvider (HITL override). */
export function KmsThemeBridge({ children }: { children: ReactNode }) {
  const base = useTheme();
  const theme = useMemo(
    () =>
      createTheme(base, {
        palette: {
          primary: {
            main: BRAND_PRIMARY,
            dark: BRAND_HOVER,
            light: BRAND_SOFT,
            contrastText: "#FFFFFF",
          },
          background: {
            default: BG_CANVAS,
            paper: BG_SURFACE,
          },
          text: {
            primary: TEXT_PRIMARY,
            secondary: TEXT_SECONDARY,
            disabled: TEXT_MUTED,
          },
          divider: BORDER_HAIRLINE,
        },
        components: {
          MuiCssBaseline: {
            styleOverrides: {
              ":root": kmsCssVars,
              body: {
                backgroundColor: BG_CANVAS,
                color: TEXT_PRIMARY,
              },
            },
          },
          MuiButton: {
            styleOverrides: {
              containedPrimary: {
                backgroundColor: BRAND_PRIMARY,
                "&:hover": { backgroundColor: BRAND_HOVER },
              },
            },
          },
        },
      }),
    [base],
  );

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}

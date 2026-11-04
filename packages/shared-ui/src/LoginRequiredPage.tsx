import { Box, Typography, Button } from '@mui/material';
import LoginIcon from '@mui/icons-material/Login';
import { MeduPortalLoginLanding } from './MeduPortalLoginLanding';

export interface LoginRequiredPageProps {
  /** آدرس کامل صفحهٔ ورود (معمولاً شامل returnUrl) */
  loginHref: string;
  /** متن پیام (پیش‌فرض: برای ادامه وارد شوید) */
  message?: string;
}

function returnUrlFromLoginHref(loginHref: string): string | undefined {
  try {
    const u = new URL(loginHref, typeof window !== 'undefined' ? window.location.origin : 'https://localhost');
    const ret = u.searchParams.get('returnUrl');
    return ret?.trim() || undefined;
  } catch {
    return undefined;
  }
}

/**
 * صفحهٔ خالی با پیام وسط و دکمهٔ انتقال به ورود.
 * در production: صفحهٔ یکپارچه my.medu (بدون فرم رمز عبور).
 */
export function LoginRequiredPage({
  loginHref,
  message = 'برای ادامه وارد شوید.',
}: LoginRequiredPageProps) {
  if (import.meta.env.PROD) {
    const returnUrl =
      returnUrlFromLoginHref(loginHref) ||
      (typeof window !== 'undefined' ? window.location.href : undefined);
    return (
      <MeduPortalLoginLanding
        returnUrl={returnUrl}
        instructionMessage={message === 'برای ادامه وارد شوید.' ? undefined : message}
      />
    );
  }

  return (
    <Box
      sx={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        px: 2,
      }}
    >
      <Typography variant="h6" color="text.primary" sx={{ mb: 2, textAlign: 'center' }}>
        {message}
      </Typography>
      <Button
        component="a"
        href={loginHref}
        variant="contained"
        startIcon={<LoginIcon />}
        size="large"
        aria-label="ورود"
      >
        ورود
      </Button>
    </Box>
  );
}

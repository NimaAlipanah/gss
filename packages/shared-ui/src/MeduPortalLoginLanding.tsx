import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import LoginRoundedIcon from '@mui/icons-material/LoginRounded';
import {
  defaultAuthConfigFallback,
  externalSsoStartUrl,
  MY_MEDU_PUBLIC_URL,
  pickMyMeduProvider,
  type PublicAuthConfig,
} from './loginPortalUtils';

const API_AUTH_CONFIG = '/api/v1/sso/auth-config';

export type MeduPortalLoginLandingProps = {
  appTitle?: string;
  appSubtitle?: string;
  instructionMessage?: string;
  returnUrl?: string;
  returnUrlFallback?: string;
  icon?: ReactNode;
  /** برچسب دکمه ورود — پیش‌فرض: «ورود به سامانه» */
  loginButtonLabel?: string;
  /** اگر تنظیم شود، دکمه مستقیماً به این آدرس می‌رود (مثلاً https://my.medu.ir) */
  loginHref?: string;
  /** متن راهنمای زیر دکمه */
  postLoginHint?: string;
  footerPrimaryLine?: string;
  footerSecondaryLine?: string;
};

const DEFAULT_POST_LOGIN_HINT =
  'پس از ورود در my.medu.ir و انتخاب سامانه مورد نظر به‌صورت خودکار به این سامانه بازمی‌گردید.';

export function MeduPortalLoginLanding({
  appTitle = 'بستر یکپارچه نوین آموزش (بینا)',
  appSubtitle = 'سامانه‌های آموزش و پرورش',
  instructionMessage = 'برای ورود به سامانه از my.medu.ir اقدام نمایید.',
  returnUrl,
  returnUrlFallback = '/',
  icon,
  loginButtonLabel = 'ورود به سامانه',
  loginHref,
  postLoginHint = DEFAULT_POST_LOGIN_HINT,
  footerPrimaryLine = 'مالکیت مادی و معنوی این سایت متعلق به وزارت آموزش و پرورش می‌باشد.',
  footerSecondaryLine = 'طراحی، تولید و توسعه توسط ایــزایران',
}: MeduPortalLoginLandingProps) {
  const [configLoading, setConfigLoading] = useState(true);
  const [authConfig, setAuthConfig] = useState<PublicAuthConfig | null>(null);

  const effectiveReturnUrl = useMemo(() => {
    if (returnUrl?.trim()) return returnUrl.trim();
    if (typeof window === 'undefined') return returnUrlFallback;
    const fromQuery = new URLSearchParams(window.location.search).get('returnUrl');
    if (fromQuery?.trim()) return fromQuery.trim();
    return `${window.location.pathname}${window.location.search}${window.location.hash}` || returnUrlFallback;
  }, [returnUrl, returnUrlFallback]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(API_AUTH_CONFIG, { credentials: 'include' });
        const json = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && json?.data) {
          setAuthConfig(json.data as PublicAuthConfig);
        } else if (!cancelled) {
          setAuthConfig(defaultAuthConfigFallback());
        }
      } catch {
        if (!cancelled) setAuthConfig(defaultAuthConfigFallback());
      } finally {
        if (!cancelled) setConfigLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const myMeduProvider = pickMyMeduProvider(authConfig?.externalProviders ?? []);

  const startLogin = useCallback(() => {
    if (myMeduProvider) {
      window.location.href = externalSsoStartUrl(myMeduProvider, effectiveReturnUrl, returnUrlFallback);
      return;
    }
    window.location.href = MY_MEDU_PUBLIC_URL;
  }, [effectiveReturnUrl, myMeduProvider, returnUrlFallback]);

  return (
    <Box
      dir="rtl"
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        color: '#0f172a',
        background:
          'radial-gradient(circle at 12% 12%, rgba(47, 109, 246, 0.14), transparent 38%), radial-gradient(circle at 88% 4%, rgba(20, 184, 166, 0.08), transparent 30%), linear-gradient(180deg, #edf1f8 0%, #f7f9fd 100%)',
      }}
    >
      <Box sx={{ flex: 1, display: 'grid', placeItems: 'center', p: { xs: 2, md: 3 } }}>
        <Box
          sx={{
            width: '100%',
            maxWidth: 440,
            bgcolor: '#fff',
            borderRadius: '1.35rem',
            border: '1px solid #d9e2f2',
            boxShadow: '0 12px 28px rgba(15, 23, 42, 0.08)',
            p: { xs: 3, md: 4 },
            textAlign: 'center',
          }}
        >
          <Box
            sx={{
              width: 56,
              height: 56,
              borderRadius: '1rem',
              bgcolor: '#2f6df6',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              mx: 'auto',
              mb: 2,
              boxShadow: '0 12px 28px rgba(47, 109, 246, 0.28)',
            }}
          >
            {icon ?? <LoginRoundedIcon />}
          </Box>

          <Typography sx={{ fontWeight: 800, fontSize: '0.98rem', mb: 0.5, lineHeight: 1.6, textAlign: 'center' }}>
            {appTitle}
          </Typography>
          {appSubtitle ? (
            <Typography sx={{ fontSize: '0.82rem', color: '#5f6b84', mb: 2, lineHeight: 1.7, textAlign: 'center' }}>
              {appSubtitle}
            </Typography>
          ) : null}

          <Typography sx={{ fontSize: '0.9rem', color: '#334155', mb: 3, lineHeight: 1.9, textAlign: 'center' }}>
            {instructionMessage}
          </Typography>

          {configLoading ? (
            <Stack spacing={1.5} alignItems="center" sx={{ py: 1 }}>
              <CircularProgress size={28} />
              <Typography variant="body2" color="text.secondary">
                در حال بارگذاری…
              </Typography>
            </Stack>
          ) : (
            <Stack spacing={1.5} alignItems="center">
              <Button
                variant="contained"
                size="large"
                fullWidth
                component={loginHref ? 'a' : 'button'}
                href={loginHref || undefined}
                endIcon={<OpenInNewRoundedIcon />}
                onClick={loginHref ? undefined : startLogin}
                sx={{
                  py: 1.35,
                  borderRadius: '0.85rem',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  bgcolor: '#2f6df6',
                  boxShadow: '0 10px 24px rgba(47, 109, 246, 0.28)',
                  '&:hover': { bgcolor: '#245bdb' },
                }}
              >
                {loginButtonLabel}
              </Button>
              <Typography sx={{ fontSize: '0.78rem', color: '#64748b', lineHeight: 1.8, textAlign: 'center' }}>
                {postLoginHint}
              </Typography>
            </Stack>
          )}
        </Box>
      </Box>

      <Box
        component="footer"
        sx={{
          flexShrink: 0,
          px: { xs: 2, md: 3 },
          py: { xs: 1.25, md: 1.5 },
          textAlign: 'center',
          borderTop: '1px solid #d9e2f2',
          background: 'linear-gradient(180deg, rgba(255,255,255,0.96) 0%, #f1f5fb 100%)',
        }}
      >
        <Typography
          sx={{
            fontSize: { xs: '0.72rem', sm: '0.78rem' },
            fontWeight: 600,
            color: '#334155',
            lineHeight: 1.75,
            mb: 0.35,
          }}
        >
          {footerPrimaryLine}
        </Typography>
        <Typography
          sx={{
            fontSize: { xs: '0.68rem', sm: '0.74rem' },
            color: '#64748b',
            lineHeight: 1.7,
          }}
        >
          {footerSecondaryLine}
        </Typography>
      </Box>
    </Box>
  );
}

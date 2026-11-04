import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import EngineeringRoundedIcon from '@mui/icons-material/EngineeringRounded';
import { MeduPortalLoginLanding, MY_MEDU_PUBLIC_URL } from '@integrated-systems/shared-ui';
import { useAuth } from '../context/AuthContext';
import { startImpersonation, ImpersonationApiError } from '../api/impersonation';
import { syncInternshipAfterImpersonationChange } from '../legacy/internshipRoleSwitchSync';
import { INTERNSHIP_DASHBOARD_PATH, LOGIN_PATH, SSO_API_BASE } from '../api/config';
import { env } from '../env';
import { externalStartUrl } from '../utils/ssoLogin';
import { INTERNSHIP_BINA_PLATFORM_TITLE_FA } from '../config/internshipAppBranding';

const API_AUTH_CONFIG = `${SSO_API_BASE}/auth-config`;

type ExternalProvider = {
  id: string;
  displayName: string;
  startPath: string;
};

type AuthConfig = {
  passwordLoginEnabled: boolean;
  passwordLoginDisabledMessageFa: string;
  externalProviders: ExternalProvider[];
};

/** حساب‌های نمایشی پروتوتایپ — فقط وقتی VITE_ALLOW_DEMO_LOGIN فعال است */
const DEMO_ACCOUNTS = [
  { label: 'مدیر هنرستان', natcode: '5551112233' },
  { label: 'کارشناس منطقه', natcode: '6667778899' },
  { label: 'کارشناس استان', natcode: '1112223334' },
  { label: 'کارشناس ستاد', natcode: '7778889990' },
  { label: 'مربی ناظر', natcode: '4449998877' },
  { label: 'هنرجو', natcode: '0123456789' },
];

function currentReturnUrl(): string {
  if (typeof window === 'undefined') return INTERNSHIP_DASHBOARD_PATH;
  const fromQuery = new URLSearchParams(window.location.search).get('returnUrl');
  return fromQuery?.trim() || INTERNSHIP_DASHBOARD_PATH;
}

export function LoginPage() {
  const { refreshSession } = useAuth();
  const returnUrl = currentReturnUrl();

  if (import.meta.env.PROD) {
    return (
      <MeduPortalLoginLanding
        appTitle={INTERNSHIP_BINA_PLATFORM_TITLE_FA}
        appSubtitle="سامانه کارورزی"
        instructionMessage="برای ورود به سامانه از my.medu.ir اقدام نمایید."
        loginButtonLabel="ورود به سامانه"
        loginHref={MY_MEDU_PUBLIC_URL}
        returnUrl={returnUrl}
        icon={<EngineeringRoundedIcon sx={{ fontSize: 28 }} />}
      />
    );
  }

  const shellLoginUrl = `${LOGIN_PATH}?returnUrl=${encodeURIComponent(returnUrl)}`;

  const [natcode, setNatcode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [configLoading, setConfigLoading] = useState(true);
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);

  const externalProviders = authConfig?.externalProviders ?? [];
  const myMeduProvider = externalProviders.find((p) => p.id === 'my-medu') ?? externalProviders[0];

  const startExternalLogin = useCallback(
    (provider: ExternalProvider) => {
      window.location.href = externalStartUrl(provider, returnUrl);
    },
    [returnUrl],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(API_AUTH_CONFIG, { credentials: 'include' });
        const json = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && json?.data) {
          setAuthConfig(json.data as AuthConfig);
        }
      } finally {
        if (!cancelled) setConfigLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDemoLogin = async (nationalId: string) => {
    setBusy(true);
    setError(null);
    try {
      await startImpersonation({ nationalId });
      await syncInternshipAfterImpersonationChange(refreshSession);
      window.location.replace(returnUrl);
    } catch (e) {
      const msg = e instanceof ImpersonationApiError ? e.message : 'ورود نمایشی ناموفق بود';
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        p: 2,
      }}
    >
      <Card sx={{ width: 440, maxWidth: '100%' }}>
        <CardContent>
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1 }}>
            <EngineeringRoundedIcon color="primary" />
            <Typography variant="h6" fontWeight={700}>
              {INTERNSHIP_BINA_PLATFORM_TITLE_FA}
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            برای ورود از سامانه یکپارچه my.medu.ir یا SSO باینا استفاده کنید.
          </Typography>

          {configLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
              <CircularProgress size={28} />
            </Box>
          ) : (
            <Stack spacing={1.5}>
              {myMeduProvider ? (
                <Button
                  variant="contained"
                  size="large"
                  fullWidth
                  endIcon={<OpenInNewRoundedIcon />}
                  onClick={() => startExternalLogin(myMeduProvider)}
                  disabled={busy}
                >
                  {myMeduProvider.displayName}
                </Button>
              ) : null}

              {myMeduProvider ? (
                <Divider>
                  <Typography variant="caption" color="text.secondary">
                    یا
                  </Typography>
                </Divider>
              ) : null}

              <Button
                variant={myMeduProvider ? 'outlined' : 'contained'}
                size="large"
                fullWidth
                href={shellLoginUrl}
                disabled={busy}
              >
                ورود با سامانه یکپارچه (SSO)
              </Button>
            </Stack>
          )}

          {env.ALLOW_DEMO_LOGIN ? (
            <>
              <Divider sx={{ my: 3 }}>ورود نمایشی (تست و پایلوت)</Divider>

              {error ? (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              ) : null}

              <Stack spacing={1.5}>
                <TextField
                  label="کد ملی"
                  value={natcode}
                  onChange={(e) => setNatcode(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  size="small"
                  fullWidth
                />
                <Button
                  variant="outlined"
                  disabled={busy || natcode.length !== 10}
                  onClick={() => void handleDemoLogin(natcode)}
                >
                  ورود نمایشی با کد ملی
                </Button>
              </Stack>

              <Typography variant="caption" color="text.secondary" sx={{ mt: 2, display: 'block' }}>
                میان‌برهای نقش (کد ملی نمونه):
              </Typography>
              <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1 }}>
                {DEMO_ACCOUNTS.map((acc) => (
                  <Button
                    key={acc.natcode}
                    size="small"
                    variant="text"
                    disabled={busy}
                    onClick={() => void handleDemoLogin(acc.natcode)}
                  >
                    {acc.label}
                  </Button>
                ))}
              </Stack>
            </>
          ) : null}
        </CardContent>
      </Card>
    </Box>
  );
}

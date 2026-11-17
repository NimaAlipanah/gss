import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import LoginIcon from '@mui/icons-material/Login';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import {
  MeduPortalLoginLanding,
  MY_MEDU_PUBLIC_URL,
  defaultAuthConfigFallback,
  externalSsoStartUrl,
  shouldShowPasswordLoginUi,
  type PublicAuthConfig,
} from '@integrated-systems/shared-ui';
import { resolvePortalLoginBranding } from '../lib/portalLoginBranding';

const API_LOGIN = '/api/v1/sso/login';
const API_AUTH_CONFIG = '/api/v1/sso/auth-config';

/** فقط dev — بدون fetch در runtime؛ شماره‌ها از scripts/campaign/fake-data.mjs */
const DEV_ACCOUNTS = [
  { phone: "09120000001", label: "مدیر سامانه — همه نقش‌ها", roles: ["app-manager","director","expert","expert-province","teacher","public"] },
  { phone: "09120000002", label: "کارشناس ستاد + مدیرکل", roles: ["expert","director"] },
  { phone: "09120000003", label: "کارشناس استان", roles: ["expert-province"] },
  { phone: "09120000004", label: "کارشناس منطقه", roles: ["expert-province"] },
  { phone: "09120000006", label: "ممیز", roles: ["auditor"] },
  { phone: "09120000007", label: "کارشناس مدرسه", roles: ["expert"] },
  { phone: "09120000009", label: "عموم", roles: ["public"] },
] as const;
const DEV_PASSWORD = "Campaign@1405";

/**
 * مقصد بعد از لاگین با رمز (لوکال چندپورت): اگر returnUrl مطلق و روی host دیگر باشد
 * (مثلاً 3033 در حالی که MF-SSO روی 5176 است) نباید به path نسبی تبدیل شود؛
 * وگرنه مرورگر روی baseی /login/ می‌ماند و Vite پیام /login/taraz/ می‌دهد.
 */
function resolveReturnHref(returnUrl: string): string {
  const raw = String(returnUrl ?? '').trim() || '/';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  try {
    const u = new URL(raw);
    if (typeof window !== 'undefined' && u.origin === window.location.origin) {
      return `${u.pathname}${u.search}${u.hash}` || '/';
    }
    return u.href;
  } catch {
    return '/';
  }
}

function DevPasswordLoginForm({
  authConfig,
  returnUrl,
}: {
  authConfig: PublicAuthConfig | null;
  returnUrl: string;
}) {
  const [cellphone, setCellphone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const externalProviders = authConfig?.externalProviders ?? [];
  const showExternalProviders = externalProviders.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!cellphone.trim() || !password) {
      setError('شماره تلفن همراه و رمز عبور را وارد کنید.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(API_LOGIN, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cellphone: cellphone.trim(), password }),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        window.location.href = returnUrl;
        return;
      }
      if (res.status === 403 && data?.code === 'PASSWORD_LOGIN_DISABLED') {
        setError(data?.error || authConfig?.passwordLoginDisabledMessageFa || 'ورود با رمز عبور غیرفعال است.');
        return;
      }
      setError(
        data?.error ||
          (res.status === 401
            ? 'شماره تلفن همراه یا رمز عبور اشتباه است.'
            : 'خطا در ورود. دوباره تلاش کنید.'),
      );
    } catch {
      setError('اتصال برقرار نشد. لطفاً اتصال شبکه را بررسی کنید.');
    } finally {
      setLoading(false);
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
      <Paper
        ref={formRef}
        elevation={2}
        component="form"
        onSubmit={handleSubmit}
        sx={{ width: '100%', maxWidth: 420, p: 4, borderRadius: 2 }}
      >
        <Typography variant="h5" component="h1" gutterBottom sx={{ fontWeight: 700, textAlign: 'center' }}>
          ورود (محیط توسعه)
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', mb: 3 }}>
          فقط در development — در production فرم رمز عبور نمایش داده نمی‌شود.
        </Typography>

        {error ? (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        ) : null}

        {showExternalProviders ? (
          <Stack spacing={1.5} sx={{ mb: 3 }}>
            {externalProviders.map((provider) => (
              <Button
                key={provider.id}
                variant="outlined"
                fullWidth
                size="large"
                startIcon={<OpenInNewRoundedIcon />}
                href={externalSsoStartUrl(provider, returnUrl)}
                disabled={loading}
              >
                {provider.displayName}
              </Button>
            ))}
            <Divider>یا</Divider>
          </Stack>
        ) : null}

        <TextField
          label="شماره تلفن همراه"
          value={cellphone}
          onChange={(e) => setCellphone(e.target.value)}
          fullWidth
          autoComplete="cellphone"
          autoFocus
          disabled={loading}
          sx={{ mb: 2 }}
        />
        <TextField
          label="رمز عبور"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          fullWidth
          autoComplete="current-password"
          disabled={loading}
          sx={{ mb: 3 }}
        />
        <Button
          type="submit"
          variant="contained"
          fullWidth
          size="large"
          startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <LoginIcon />}
          disabled={loading}
        >
          {loading ? 'در حال ورود...' : 'ورود با رمز عبور'}
        </Button>
        <Divider sx={{ my: 3 }}>ورود سریع تستی (فقط محیط توسعه)</Divider>
        <Stack spacing={1}>
          {DEV_ACCOUNTS.map((acc) => (
            <Button
              key={acc.phone}
              variant="outlined"
              size="small"
              fullWidth
              disabled={loading}
              onClick={() => {
                setCellphone(acc.phone);
                setPassword(DEV_PASSWORD);
                setError(null);
                // submit برنامه‌ای با همان handleSubmit — redirect از طریق returnUrl حفظ می‌شود
                requestAnimationFrame(() => {
                  formRef.current?.requestSubmit();
                });
              }}
            >
              {`${acc.label} (${acc.roles.join(' + ')}) — ${acc.phone}`}
            </Button>
          ))}
        </Stack>
      </Paper>
    </Box>
  );
}

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const [configLoading, setConfigLoading] = useState(true);
  const [authConfig, setAuthConfig] = useState<PublicAuthConfig | null>(null);
  const loaded = useRef(false);

  const returnUrl = searchParams.get('returnUrl') || '/';

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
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

  const showPasswordForm = useMemo(
    () => shouldShowPasswordLoginUi(authConfig?.passwordLoginEnabled),
    [authConfig?.passwordLoginEnabled],
  );

  if (import.meta.env.PROD || !showPasswordForm) {
    const branding = resolvePortalLoginBranding(returnUrl);
    return (
      <MeduPortalLoginLanding
        appTitle={branding.appTitle}
        appSubtitle={branding.appSubtitle}
        instructionMessage="برای ورود به سامانه از my.medu.ir اقدام نمایید."
        loginButtonLabel="ورود به سامانه"
        loginHref={MY_MEDU_PUBLIC_URL}
        returnUrl={returnUrl}
      />
    );
  }

  if (configLoading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  return <DevPasswordLoginForm authConfig={authConfig} returnUrl={resolveReturnHref(returnUrl)} />;
}

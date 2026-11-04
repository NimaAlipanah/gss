import { Box, Typography, Button, Paper, alpha } from '@mui/material';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';

function ForbiddenIllustration() {
  return (
    <Box
      component="svg"
      viewBox="0 0 360 240"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-hidden
      sx={{ width: '100%', maxWidth: 340, height: 210, display: 'block', mx: 'auto' }}
    >
      <ellipse cx="180" cy="218" rx="130" ry="16" fill="#0f172a" opacity="0.07" />
      <ellipse cx="72" cy="88" rx="52" ry="44" fill="#dbeafe" opacity="0.85" />
      <ellipse cx="296" cy="148" rx="44" ry="36" fill="#fecdd3" opacity="0.55" />
      <rect x="62" y="44" width="216" height="142" rx="18" fill="#eef2ff" stroke="#1e293b" strokeWidth="3.5" />
      <rect x="62" y="44" width="216" height="30" rx="18" fill="#c7d2fe" />
      <rect x="62" y="60" width="216" height="14" fill="#eef2ff" />
      <circle cx="84" cy="59" r="5.5" fill="#f87171" stroke="#1e293b" strokeWidth="1.5" />
      <circle cx="102" cy="59" r="5.5" fill="#fbbf24" stroke="#1e293b" strokeWidth="1.5" />
      <circle cx="120" cy="59" r="5.5" fill="#4ade80" stroke="#1e293b" strokeWidth="1.5" />
      <rect x="88" y="96" width="164" height="16" rx="8" fill="#fff" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="5 5" />
      <rect x="88" y="122" width="164" height="16" rx="8" fill="#fff" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="5 5" />
      <rect x="88" y="148" width="108" height="16" rx="8" fill="#fff" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="5 5" />
      <g transform="translate(208 128)">
        <rect x="0" y="32" width="64" height="54" rx="12" fill="#fde047" stroke="#1e293b" strokeWidth="3.5" />
        <path d="M16 32 V20 a16 16 0 0 1 32 0 v12" fill="none" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="32" cy="58" r="7" fill="#1e293b" />
        <rect x="28.5" y="58" width="7" height="16" rx="2" fill="#1e293b" />
      </g>
    </Box>
  );
}

function NotFoundIllustration() {
  return (
    <Box
      component="svg"
      viewBox="0 0 360 240"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-hidden
      sx={{ width: '100%', maxWidth: 340, height: 210, display: 'block', mx: 'auto' }}
    >
      <ellipse cx="180" cy="218" rx="130" ry="16" fill="#0f172a" opacity="0.07" />
      <ellipse cx="288" cy="72" rx="48" ry="40" fill="#bae6fd" opacity="0.7" />
      <ellipse cx="68" cy="160" rx="40" ry="34" fill="#ddd6fe" opacity="0.55" />
      <rect x="62" y="44" width="216" height="142" rx="18" fill="#e0f2fe" stroke="#1e293b" strokeWidth="3.5" />
      <rect x="62" y="44" width="216" height="30" rx="18" fill="#7dd3fc" />
      <rect x="62" y="60" width="216" height="14" fill="#e0f2fe" />
      <circle cx="84" cy="59" r="5.5" fill="#f87171" stroke="#1e293b" strokeWidth="1.5" />
      <circle cx="102" cy="59" r="5.5" fill="#fbbf24" stroke="#1e293b" strokeWidth="1.5" />
      <circle cx="120" cy="59" r="5.5" fill="#4ade80" stroke="#1e293b" strokeWidth="1.5" />
      <text x="170" y="128" textAnchor="middle" fontSize="48" fontWeight="900" fill="#64748b" opacity="0.28">
        ?
      </text>
      <path d="M96 152 h148" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" strokeDasharray="9 9" />
      <g transform="translate(214 100)">
        <circle cx="40" cy="40" r="32" fill="#fff" stroke="#1e293b" strokeWidth="3.5" />
        <circle cx="40" cy="40" r="20" fill="#f0f9ff" stroke="#0ea5e9" strokeWidth="3.5" />
        <line x1="58" y1="58" x2="78" y2="78" stroke="#1e293b" strokeWidth="6" strokeLinecap="round" />
      </g>
    </Box>
  );
}

function ServerMonitorIllustration({ label, accent }: { label: string; accent: string }) {
  return (
    <Box component="svg" viewBox="0 0 360 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden sx={{ width: '100%', maxWidth: 340, height: 210, display: 'block', mx: 'auto' }}>
      <ellipse cx="180" cy="218" rx="130" ry="16" fill="#0f172a" opacity="0.07" />
      <rect x="98" y="52" width="164" height="108" rx="14" fill="#fff" stroke="#1e293b" strokeWidth="3.5" />
      <rect x="110" y="64" width="140" height="72" rx="8" fill="#334155" />
      <text x="180" y="92" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff" opacity="0.85">ERROR</text>
      <text x="180" y="122" textAnchor="middle" fontSize="28" fontWeight="900" fill={accent}>{label}</text>
    </Box>
  );
}

function GatewayTimeoutIllustration() {
  return (
    <Box component="svg" viewBox="0 0 360 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden sx={{ width: '100%', maxWidth: 340, height: 210, display: 'block', mx: 'auto' }}>
      <circle cx="180" cy="118" r="52" fill="#fff" stroke="#1e293b" strokeWidth="3.5" />
      <line x1="180" y1="118" x2="180" y2="88" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
      <line x1="180" y1="118" x2="204" y2="132" stroke="#6366f1" strokeWidth="4" strokeLinecap="round" />
      <text x="180" y="188" textAnchor="middle" fontSize="30" fontWeight="900" fill="#6366f1">504</text>
    </Box>
  );
}

type ShellErrorVariant =
  | 'forbidden'
  | 'notFound'
  | 'internalError'
  | 'badGateway'
  | 'serviceUnavailable'
  | 'gatewayTimeout';

const SHELL_ERROR_THEME: Record<
  ShellErrorVariant,
  {
    mesh: string;
    codeGradient: string;
    chip: { color: string; bg: string; border: string };
    buttonShadow: string;
    Illustration: () => JSX.Element;
  }
> = {
  forbidden: {
    mesh: `radial-gradient(circle at 15% 12%, ${alpha('#ef4444', 0.18)} 0%, transparent 42%), radial-gradient(circle at 85% 88%, rgba(251, 146, 60, 0.14) 0%, transparent 40%), linear-gradient(180deg, #fff7ed 0%, #fef2f2 38%, #f8fafc 100%)`,
    codeGradient: 'linear-gradient(135deg, #ef4444 0%, #f97316 55%, #fb923c 100%)',
    chip: { color: '#b91c1c', bg: 'rgba(254, 226, 226, 0.95)', border: 'rgba(248, 113, 113, 0.45)' },
    buttonShadow: '0 12px 32px rgba(239, 68, 68, 0.32)',
    Illustration: ForbiddenIllustration,
  },
  notFound: {
    mesh: `radial-gradient(circle at 82% 10%, ${alpha('#0284c7', 0.16)} 0%, transparent 42%), radial-gradient(circle at 12% 90%, rgba(99, 102, 241, 0.12) 0%, transparent 40%), linear-gradient(180deg, #f0f9ff 0%, #eff6ff 38%, #f8fafc 100%)`,
    codeGradient: 'linear-gradient(135deg, #0284c7 0%, #2563eb 52%, #6366f1 100%)',
    chip: { color: '#0369a1', bg: 'rgba(224, 242, 254, 0.95)', border: 'rgba(56, 189, 248, 0.45)' },
    buttonShadow: '0 12px 32px rgba(14, 165, 233, 0.28)',
    Illustration: NotFoundIllustration,
  },
  internalError: {
    mesh: `radial-gradient(circle at 18% 14%, ${alpha('#7c3aed', 0.16)} 0%, transparent 42%), linear-gradient(180deg, #faf5ff 0%, #f5f3ff 38%, #f8fafc 100%)`,
    codeGradient: 'linear-gradient(135deg, #7c3aed 0%, #9333ea 52%, #a855f7 100%)',
    chip: { color: '#6b21a8', bg: 'rgba(243, 232, 255, 0.95)', border: 'rgba(192, 132, 252, 0.45)' },
    buttonShadow: '0 12px 32px rgba(124, 58, 237, 0.28)',
    Illustration: () => <ServerMonitorIllustration label="500" accent="#fbbf24" />,
  },
  badGateway: {
    mesh: `radial-gradient(circle at 16% 12%, ${alpha('#f97316', 0.16)} 0%, transparent 42%), linear-gradient(180deg, #fff7ed 0%, #ffedd5 38%, #f8fafc 100%)`,
    codeGradient: 'linear-gradient(135deg, #ea580c 0%, #f97316 52%, #fb923c 100%)',
    chip: { color: '#9a3412', bg: 'rgba(255, 237, 213, 0.95)', border: 'rgba(251, 146, 60, 0.45)' },
    buttonShadow: '0 12px 32px rgba(249, 115, 22, 0.28)',
    Illustration: () => <ServerMonitorIllustration label="502" accent="#fb923c" />,
  },
  serviceUnavailable: {
    mesh: `radial-gradient(circle at 14% 10%, ${alpha('#0ea5e9', 0.15)} 0%, transparent 42%), linear-gradient(180deg, #f0f9ff 0%, #e0f2fe 38%, #f8fafc 100%)`,
    codeGradient: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 52%, #0369a1 100%)',
    chip: { color: '#0c4a6e', bg: 'rgba(224, 242, 254, 0.95)', border: 'rgba(56, 189, 248, 0.45)' },
    buttonShadow: '0 12px 32px rgba(14, 165, 233, 0.28)',
    Illustration: () => <ServerMonitorIllustration label="503" accent="#38bdf8" />,
  },
  gatewayTimeout: {
    mesh: `radial-gradient(circle at 80% 12%, ${alpha('#6366f1', 0.15)} 0%, transparent 42%), linear-gradient(180deg, #eef2ff 0%, #e0e7ff 38%, #f8fafc 100%)`,
    codeGradient: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 52%, #4338ca 100%)',
    chip: { color: '#3730a3', bg: 'rgba(224, 231, 255, 0.95)', border: 'rgba(129, 140, 248, 0.45)' },
    buttonShadow: '0 12px 32px rgba(99, 102, 241, 0.28)',
    Illustration: GatewayTimeoutIllustration,
  },
};

function StandaloneErrorShell({
  code,
  title,
  message,
  variant,
}: {
  code: '403' | '404' | '500' | '502' | '503' | '504';
  title: string;
  message: string;
  variant: ShellErrorVariant;
}) {
  const theme = SHELL_ERROR_THEME[variant];
  const Illustration = theme.Illustration;

  return (
    <Box
      dir="rtl"
      sx={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: 2,
        py: 3,
        overflow: 'hidden',
        background: theme.mesh,
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: '100%',
          maxWidth: 460,
          px: { xs: 3, sm: 4.5 },
          py: { xs: 3.5, sm: 4.5 },
          borderRadius: 4,
          border: '1px solid',
          borderColor: alpha('#fff', 0.85),
          bgcolor: alpha('#fff', 0.92),
          backdropFilter: 'blur(12px)',
          boxShadow: `0 1px 0 ${alpha('#fff', 0.95)} inset, 0 28px 72px ${alpha('#0f172a', 0.08)}`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
        }}
      >
        <Box sx={{ width: '100%', mb: 0.5 }}>
          <Illustration />
        </Box>

        <Typography
          component="p"
          aria-hidden
          sx={{
            m: 0,
            fontSize: { xs: '4rem', sm: '4.75rem' },
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: '-0.06em',
            background: theme.codeGradient,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
            mb: 1.25,
          }}
        >
          {code}
        </Typography>

        <Box
          sx={{
            display: 'inline-flex',
            px: 2,
            py: 0.5,
            mb: 2,
            borderRadius: 999,
            bgcolor: theme.chip.bg,
            border: '1px solid',
            borderColor: theme.chip.border,
          }}
        >
          <Typography component="span" sx={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.28em', color: theme.chip.color }}>
            {code}
          </Typography>
        </Box>

        <Typography variant="h4" sx={{ fontWeight: 900, fontSize: { xs: '1.35rem', sm: '1.55rem' }, mb: 1.25 }}>
          {title}
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 2, maxWidth: 360, mb: 3.5 }}>
          {message}
        </Typography>
        <Button
          component="a"
          href="/"
          variant="contained"
          size="large"
          startIcon={<HomeOutlinedIcon />}
          sx={{
            px: 4,
            py: 1.45,
            borderRadius: 999,
            fontWeight: 800,
            textTransform: 'none',
            boxShadow: theme.buttonShadow,
            '&:hover': { transform: 'translateY(-2px)' },
          }}
        >
          بازگشت به داشبورد
        </Button>
      </Paper>
    </Box>
  );
}

export function ShellForbiddenPage() {
  return (
    <StandaloneErrorShell
      code="403"
      variant="forbidden"
      title="دسترسی غیرمجاز"
      message="شما به این بخش دسترسی ندارید."
    />
  );
}

export function ShellNotFoundPage() {
  return (
    <StandaloneErrorShell
      code="404"
      variant="notFound"
      title="صفحه یافت نشد"
      message="آدرس واردشده در این سامانه وجود ندارد."
    />
  );
}

export function ShellInternalServerErrorPage() {
  return (
    <StandaloneErrorShell
      code="500"
      variant="internalError"
      title="خطای سرور"
      message="مشکلی در پردازش درخواست پیش آمده است. لطفاً چند لحظه بعد دوباره تلاش کنید."
    />
  );
}

export function ShellBadGatewayPage() {
  return (
    <StandaloneErrorShell
      code="502"
      variant="badGateway"
      title="خطای دروازه"
      message="ارتباط با سرویس پشتیبان برقرار نشد. لطفاً چند لحظه بعد دوباره تلاش کنید."
    />
  );
}

export function ShellServiceUnavailablePage() {
  return (
    <StandaloneErrorShell
      code="503"
      variant="serviceUnavailable"
      title="سرویس در دسترس نیست"
      message="سامانه موقتاً در دسترس نیست یا در حال به‌روزرسانی است. لطفاً بعداً مراجعه کنید."
    />
  );
}

export function ShellGatewayTimeoutPage() {
  return (
    <StandaloneErrorShell
      code="504"
      variant="gatewayTimeout"
      title="زمان پاسخ به پایان رسید"
      message="ارتباط با سرور بیش از حد طول کشید. لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید."
    />
  );
}

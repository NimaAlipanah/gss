import type { ReactElement } from 'react';
import {
  BadGatewayIllustrationSvg,
  ForbiddenIllustrationSvg,
  GatewayTimeoutIllustrationSvg,
  InternalServerErrorIllustrationSvg,
  NotFoundIllustrationSvg,
  ServiceUnavailableIllustrationSvg,
} from '../../helpers/auth/errorPageIllustrations';

type FactoryParts = {
  Box: any;
  Typography: any;
  Button: any;
  Paper: any;
  HomeIcon: any;
  alpha: (color: string, opacity: number) => string;
};

export type StandaloneErrorCode = '403' | '404' | '500' | '502' | '503' | '504';
export type StandaloneErrorVariant =
  | 'forbidden'
  | 'notFound'
  | 'internalError'
  | 'badGateway'
  | 'serviceUnavailable'
  | 'gatewayTimeout';

const VARIANT_THEME: Record<
  StandaloneErrorVariant,
  {
    codeGradient: string;
    chipColor: string;
    chipBg: string;
    chipBorder: string;
    mesh: (main: string, alphaFn: FactoryParts['alpha']) => string;
    buttonShadow: string;
    buttonHoverShadow: string;
    Illustration: (props: { height?: number }) => ReactElement;
    meshMain: string;
  }
> = {
  forbidden: {
    codeGradient: 'linear-gradient(135deg, #ef4444 0%, #f97316 55%, #fb923c 100%)',
    chipColor: '#b91c1c',
    chipBg: 'rgba(254, 226, 226, 0.95)',
    chipBorder: 'rgba(248, 113, 113, 0.45)',
    mesh: (main, alphaFn) =>
      `radial-gradient(circle at 15% 12%, ${alphaFn(main, 0.18)} 0%, transparent 42%),
       radial-gradient(circle at 85% 88%, rgba(251, 146, 60, 0.14) 0%, transparent 40%),
       linear-gradient(180deg, #fff7ed 0%, #fef2f2 38%, #f8fafc 100%)`,
    buttonShadow: '0 12px 32px rgba(239, 68, 68, 0.32)',
    buttonHoverShadow: '0 16px 40px rgba(239, 68, 68, 0.4)',
    Illustration: ForbiddenIllustrationSvg,
    meshMain: '#ef4444',
  },
  notFound: {
    codeGradient: 'linear-gradient(135deg, #0284c7 0%, #2563eb 52%, #6366f1 100%)',
    chipColor: '#0369a1',
    chipBg: 'rgba(224, 242, 254, 0.95)',
    chipBorder: 'rgba(56, 189, 248, 0.45)',
    mesh: (main, alphaFn) =>
      `radial-gradient(circle at 82% 10%, ${alphaFn(main, 0.16)} 0%, transparent 42%),
       radial-gradient(circle at 12% 90%, rgba(99, 102, 241, 0.12) 0%, transparent 40%),
       linear-gradient(180deg, #f0f9ff 0%, #eff6ff 38%, #f8fafc 100%)`,
    buttonShadow: '0 12px 32px rgba(14, 165, 233, 0.28)',
    buttonHoverShadow: '0 16px 40px rgba(14, 165, 233, 0.38)',
    Illustration: NotFoundIllustrationSvg,
    meshMain: '#0284c7',
  },
  internalError: {
    codeGradient: 'linear-gradient(135deg, #7c3aed 0%, #9333ea 52%, #a855f7 100%)',
    chipColor: '#6b21a8',
    chipBg: 'rgba(243, 232, 255, 0.95)',
    chipBorder: 'rgba(192, 132, 252, 0.45)',
    mesh: (main, alphaFn) =>
      `radial-gradient(circle at 18% 14%, ${alphaFn(main, 0.16)} 0%, transparent 42%),
       radial-gradient(circle at 84% 86%, rgba(251, 191, 36, 0.12) 0%, transparent 40%),
       linear-gradient(180deg, #faf5ff 0%, #f5f3ff 38%, #f8fafc 100%)`,
    buttonShadow: '0 12px 32px rgba(124, 58, 237, 0.28)',
    buttonHoverShadow: '0 16px 40px rgba(124, 58, 237, 0.38)',
    Illustration: InternalServerErrorIllustrationSvg,
    meshMain: '#7c3aed',
  },
  badGateway: {
    codeGradient: 'linear-gradient(135deg, #ea580c 0%, #f97316 52%, #fb923c 100%)',
    chipColor: '#9a3412',
    chipBg: 'rgba(255, 237, 213, 0.95)',
    chipBorder: 'rgba(251, 146, 60, 0.45)',
    mesh: (main, alphaFn) =>
      `radial-gradient(circle at 16% 12%, ${alphaFn(main, 0.16)} 0%, transparent 42%),
       radial-gradient(circle at 86% 88%, rgba(251, 191, 36, 0.12) 0%, transparent 40%),
       linear-gradient(180deg, #fff7ed 0%, #ffedd5 38%, #f8fafc 100%)`,
    buttonShadow: '0 12px 32px rgba(249, 115, 22, 0.28)',
    buttonHoverShadow: '0 16px 40px rgba(249, 115, 22, 0.38)',
    Illustration: BadGatewayIllustrationSvg,
    meshMain: '#f97316',
  },
  serviceUnavailable: {
    codeGradient: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 52%, #0369a1 100%)',
    chipColor: '#0c4a6e',
    chipBg: 'rgba(224, 242, 254, 0.95)',
    chipBorder: 'rgba(56, 189, 248, 0.45)',
    mesh: (main, alphaFn) =>
      `radial-gradient(circle at 14% 10%, ${alphaFn(main, 0.15)} 0%, transparent 42%),
       radial-gradient(circle at 88% 88%, rgba(14, 165, 233, 0.12) 0%, transparent 40%),
       linear-gradient(180deg, #f0f9ff 0%, #e0f2fe 38%, #f8fafc 100%)`,
    buttonShadow: '0 12px 32px rgba(14, 165, 233, 0.28)',
    buttonHoverShadow: '0 16px 40px rgba(14, 165, 233, 0.38)',
    Illustration: ServiceUnavailableIllustrationSvg,
    meshMain: '#0ea5e9',
  },
  gatewayTimeout: {
    codeGradient: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 52%, #4338ca 100%)',
    chipColor: '#3730a3',
    chipBg: 'rgba(224, 231, 255, 0.95)',
    chipBorder: 'rgba(129, 140, 248, 0.45)',
    mesh: (main, alphaFn) =>
      `radial-gradient(circle at 80% 12%, ${alphaFn(main, 0.15)} 0%, transparent 42%),
       radial-gradient(circle at 16% 88%, rgba(99, 102, 241, 0.12) 0%, transparent 40%),
       linear-gradient(180deg, #eef2ff 0%, #e0e7ff 38%, #f8fafc 100%)`,
    buttonShadow: '0 12px 32px rgba(99, 102, 241, 0.28)',
    buttonHoverShadow: '0 16px 40px rgba(99, 102, 241, 0.38)',
    Illustration: GatewayTimeoutIllustrationSvg,
    meshMain: '#6366f1',
  },
};

export function renderStandaloneErrorPage(
  parts: FactoryParts,
  input: {
    code: StandaloneErrorCode;
    title: string;
    message: string;
    homeHref: string;
    homeLabel?: string;
    variant: StandaloneErrorVariant;
  },
) {
  const { Box, Typography, Button, Paper, HomeIcon, alpha } = parts;
  const { code, title, message, homeHref, homeLabel = 'بازگشت به صفحهٔ اصلی', variant } = input;
  const theme = VARIANT_THEME[variant];
  const Illustration = theme.Illustration;

  return (
    <Box
      dir="rtl"
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: (t: { zIndex?: { modal?: number } }) => (t.zIndex?.modal ?? 1300) + 2,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: 2,
        py: 3,
        overflow: 'hidden',
        background: theme.mesh(theme.meshMain, alpha),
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
          <Illustration height={210} />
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
            alignItems: 'center',
            justifyContent: 'center',
            px: 2,
            py: 0.5,
            mb: 2,
            borderRadius: 999,
            bgcolor: theme.chipBg,
            border: '1px solid',
            borderColor: theme.chipBorder,
          }}
        >
          <Typography
            component="span"
            sx={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.28em', color: theme.chipColor }}
          >
            {code}
          </Typography>
        </Box>

        <Typography
          variant="h4"
          sx={{
            fontWeight: 900,
            fontSize: { xs: '1.35rem', sm: '1.55rem' },
            letterSpacing: '-0.02em',
            mb: 1.25,
          }}
        >
          {title}
        </Typography>

        <Typography
          variant="body1"
          color="text.secondary"
          sx={{
            lineHeight: 2,
            maxWidth: 360,
            mb: 3.5,
            fontSize: { xs: '0.95rem', sm: '1.02rem' },
          }}
        >
          {message}
        </Typography>

        <Button
          component="a"
          href={homeHref}
          variant="contained"
          size="large"
          startIcon={<HomeIcon />}
          sx={{
            px: 4,
            py: 1.45,
            borderRadius: 999,
            fontWeight: 800,
            fontSize: '0.96rem',
            textTransform: 'none',
            boxShadow: theme.buttonShadow,
            '&:hover': {
              boxShadow: theme.buttonHoverShadow,
              transform: 'translateY(-2px)',
            },
            transition: 'transform 0.22s ease, box-shadow 0.22s ease',
          }}
        >
          {homeLabel}
        </Button>
      </Paper>
    </Box>
  );
}

import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import WorkspacePremiumOutlinedIcon from '@mui/icons-material/WorkspacePremiumOutlined';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import HourglassTopOutlinedIcon from '@mui/icons-material/HourglassTopOutlined';
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined';
import {
  fetchMyCertificates,
  openInternshipCertificatePrint,
  type StudentCertificateSummary,
  type StudentGradeOutcome,
} from '../api/studentCertificates';
import { formatPersianDateTime, toPersianDigits } from '../utils/persianDigits';

type ResultVisual = 'pass' | 'fail' | 'pending' | 'empty';

function resolveResultVisual(outcome: StudentGradeOutcome | null): ResultVisual {
  if (!outcome) return 'empty';
  if (!outcome.isFinalized) return 'pending';
  if (String(outcome.passStatus || '').toLowerCase() === 'fail') return 'fail';
  if (String(outcome.passStatus || '').toLowerCase() === 'pass') return 'pass';
  return 'pending';
}

function formatScore(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  return toPersianDigits(Number(value).toFixed(1).replace(/\.0$/, ''));
}

function ScoreHero({
  outcome,
  visual,
  hasCertificate,
}: {
  outcome: StudentGradeOutcome | null;
  visual: ResultVisual;
  hasCertificate: boolean;
}) {
  const theme = useTheme();

  const palette =
    visual === 'pass'
      ? {
          gradient: `linear-gradient(135deg, ${theme.palette.success.dark} 0%, ${theme.palette.success.main} 45%, ${alpha(theme.palette.success.light, 0.95)} 100%)`,
          glow: alpha(theme.palette.success.main, 0.35),
          icon: <EmojiEventsOutlinedIcon sx={{ fontSize: 56, opacity: 0.92 }} />,
          label: 'نمره نهایی دوره کارورزی',
          badge: 'قبول',
          badgeColor: 'success' as const,
        }
      : visual === 'fail'
        ? {
            gradient: `linear-gradient(135deg, ${theme.palette.error.dark} 0%, ${theme.palette.error.main} 55%, ${alpha('#5c1010', 0.92)} 100%)`,
            glow: alpha(theme.palette.error.main, 0.28),
            icon: <CancelOutlinedIcon sx={{ fontSize: 56, opacity: 0.92 }} />,
            label: 'نمره نهایی دوره کارورزی',
            badge: 'مردود',
            badgeColor: 'error' as const,
          }
        : {
            gradient: `linear-gradient(135deg, ${theme.palette.warning.dark} 0%, ${theme.palette.warning.main} 50%, ${alpha(theme.palette.info.main, 0.75)} 100%)`,
            glow: alpha(theme.palette.warning.main, 0.25),
            icon: <HourglassTopOutlinedIcon sx={{ fontSize: 56, opacity: 0.92 }} />,
            label: outcome?.isFinalized ? 'وضعیت نمره' : 'نمره در حال بررسی',
            badge: outcome?.isFinalized ? 'در انتظار گواهی' : 'در انتظار تأیید',
            badgeColor: 'warning' as const,
          };

  const scoreText = formatScore(outcome?.finalScore);
  const subtitle = [outcome?.courseDisplayName, outcome?.className].filter(Boolean).join(' · ');

  return (
    <Box
      sx={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 4,
        px: { xs: 2.5, sm: 4 },
        py: { xs: 3, sm: 4 },
        color: '#fff',
        background: palette.gradient,
        boxShadow: `0 18px 40px ${palette.glow}`,
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          opacity: 0.12,
          backgroundImage:
            'repeating-linear-gradient(45deg, #fff 0, #fff 1px, transparent 0, transparent 16px)',
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          width: 220,
          height: 220,
          borderRadius: '50%',
          top: -80,
          left: -60,
          bgcolor: alpha('#fff', 0.08),
        }}
      />
      <Stack spacing={2} sx={{ position: 'relative', zIndex: 1 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2}>
          <Stack direction="row" alignItems="center" gap={1.5}>
            {palette.icon}
            <Box>
              <Typography variant="overline" sx={{ opacity: 0.9, letterSpacing: 1.2, fontWeight: 700 }}>
                {palette.label}
              </Typography>
              {subtitle ? (
                <Typography variant="body2" sx={{ opacity: 0.92, mt: 0.25, lineHeight: 1.7 }}>
                  {subtitle}
                </Typography>
              ) : null}
            </Box>
          </Stack>
          <Chip
            label={palette.badge}
            color={palette.badgeColor}
            sx={{
              fontWeight: 800,
              bgcolor: alpha('#fff', 0.16),
              color: '#fff',
              border: '1px solid',
              borderColor: alpha('#fff', 0.35),
            }}
          />
        </Stack>

        <Stack direction="row" alignItems="flex-end" justifyContent="center" gap={1} sx={{ py: 1 }}>
          <Typography
            sx={{
              fontSize: { xs: '4.5rem', sm: '5.5rem' },
              fontWeight: 900,
              lineHeight: 1,
              letterSpacing: '-0.04em',
              textShadow: '0 8px 24px rgba(0,0,0,0.18)',
            }}
          >
            {scoreText}
          </Typography>
          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, opacity: 0.85, pb: 1 }}>
            /{toPersianDigits('20')}
          </Typography>
        </Stack>

        {visual === 'fail' ? (
          <Alert
            severity="error"
            icon={false}
            sx={{
              borderRadius: 3,
              bgcolor: alpha('#000', 0.22),
              color: '#fff',
              border: `1px solid ${alpha('#fff', 0.22)}`,
              '& .MuiAlert-message': { width: '100%' },
            }}
          >
            <Typography fontWeight={800} sx={{ mb: 0.5 }}>
              در این دوره مردود شده‌اید
            </Typography>
            <Typography variant="body2" sx={{ opacity: 0.95, lineHeight: 1.85 }}>
              با توجه به نمره نهایی، گواهی پایان دوره کارورزی برای شما صادر نمی‌شود. برای اطلاعات بیشتر با
              مدیریت هنرستان تماس بگیرید.
            </Typography>
          </Alert>
        ) : null}

        {visual === 'pass' && hasCertificate ? (
          <Typography variant="body2" sx={{ textAlign: 'center', opacity: 0.95, lineHeight: 1.85 }}>
            تبریک! دوره کارورزی را با موفقیت به پایان رسانده‌اید و گواهی شما صادر شده است.
          </Typography>
        ) : null}

        {visual === 'pass' && !hasCertificate ? (
          <Typography variant="body2" sx={{ textAlign: 'center', opacity: 0.95, lineHeight: 1.85 }}>
            نمره شما تأیید شده و وضعیت شما <strong>قبول</strong> است. گواهی به‌زودی در همین صفحه قابل چاپ خواهد
            بود.
          </Typography>
        ) : null}

        {visual === 'pending' && !outcome?.isFinalized ? (
          <Typography variant="body2" sx={{ textAlign: 'center', opacity: 0.95, lineHeight: 1.85 }}>
            نمرات هنوز توسط مربی، کارگاه و مدیر مدرسه نهایی نشده‌اند. پس از تأیید نهایی، نتیجه و گواهی (در
            صورت قبولی) اینجا نمایش داده می‌شود.
          </Typography>
        ) : null}
      </Stack>
    </Box>
  );
}

function CertificateDetailsCard({
  certificate,
}: {
  certificate: StudentCertificateSummary;
}) {
  return (
    <Card variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
      <CardContent>
        <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1.5 }}>
          <WorkspacePremiumOutlinedIcon color="success" />
          <Typography variant="h6" fontWeight={800}>
            گواهینامه پایان دوره کارورزی
          </Typography>
        </Stack>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
            gap: 1.25,
            mb: 2,
          }}
        >
          <Typography variant="body2">
            <strong>شماره گواهی:</strong> {toPersianDigits(certificate.certificateNumber)}
          </Typography>
          <Typography variant="body2">
            <strong>تاریخ صدور:</strong> {formatPersianDateTime(certificate.issuedAt)}
          </Typography>
        </Box>
        <Button
          variant="contained"
          color="success"
          size="large"
          startIcon={<PrintOutlinedIcon />}
          onClick={() => openInternshipCertificatePrint(certificate.id)}
          sx={{ borderRadius: 2.5, px: 3 }}
        >
          مشاهده و چاپ گواهی
        </Button>
      </CardContent>
    </Card>
  );
}

function EmptyStateCard() {
  return (
    <Card variant="outlined" sx={{ borderRadius: 3 }}>
      <CardContent sx={{ textAlign: 'center', py: 6 }}>
        <WorkspacePremiumOutlinedIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
        <Typography variant="h6" fontWeight={800}>
          هنوز نمره نهایی ثبت نشده
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1, lineHeight: 1.9, maxWidth: 420, mx: 'auto' }}>
          پس از ثبت و تأیید نهایی نمرات توسط مدرسه، نتیجه دوره و در صورت قبولی، گواهی کارورزی در این بخش
          نمایش داده می‌شود.
        </Typography>
      </CardContent>
    </Card>
  );
}

export function StudentCertificatePage() {
  const certsQuery = useQuery({
    queryKey: ['internship', 'myCertificates'],
    queryFn: fetchMyCertificates,
    staleTime: 15_000,
  });

  const certificates = certsQuery.data?.certificates ?? [];
  const outcome = certsQuery.data?.outcome ?? null;
  const latest = certificates[0] ?? null;
  const visual = resolveResultVisual(outcome);

  if (certsQuery.isLoading) {
    return (
      <Stack alignItems="center" py={8}>
        <CircularProgress />
      </Stack>
    );
  }

  if (certsQuery.error) {
    return (
      <Alert severity="error" sx={{ borderRadius: 2 }}>
        {(certsQuery.error as Error)?.message || 'خطا در بارگذاری گواهی'}
      </Alert>
    );
  }

  if (visual === 'empty') {
    return <EmptyStateCard />;
  }

  return (
    <Stack spacing={2.5}>
      <ScoreHero outcome={outcome} visual={visual} hasCertificate={Boolean(latest)} />
      {latest && visual === 'pass' ? <CertificateDetailsCard certificate={latest} /> : null}
    </Stack>
  );
}

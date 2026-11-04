import { Box, Button, CircularProgress, Typography } from '@mui/material';
import type { BootstrapFailureReason } from './legacyAuth';

export type BootstrapFailureKind = BootstrapFailureReason | 'exhausted' | undefined;

export function bootstrapFailureCopy(reason: BootstrapFailureKind): {
  title: string;
  description: string;
  showRetry: boolean;
  retryLabel: string;
} {
  switch (reason) {
    case 'no_roles':
      return {
        title: 'دسترسی به سامانه کارورزی برای این کاربر تعریف نشده',
        description:
          'این حساب کاربری هیچ نقش مجاز در اپ کارورزی و کارآموزی ندارد (مثل هنرجو، مدیر هنرستان، کارشناس منطقه/استان/ستاد). ' +
          'اگر در حالت تست/impersonation هستید، برای کاربر هدف در UPRO/IAM نقش مناسب تعریف کنید؛ در غیر این صورت با مدیر سامانه تماس بگیرید.',
        showRetry: true,
        retryLabel: 'بررسی مجدد',
      };
    case 'vocational_required':
      return {
        title: 'دسترسی فقط برای هنرستان‌ها',
        description:
          'سامانه کارورزی و کارآموزی فقط برای هنرستان‌های فنی‌حرفه‌ای و کاردانش (و نقش‌های مرتبط) فعال است. ' +
          'مدرسهٔ تحت مدیریت شما در این دسته نیست.',
        showRetry: false,
        retryLabel: '',
      };
    case 'student_eligibility':
      return {
        title: 'شرایط هنرجو برقرار نیست',
        description:
          'دسترسی هنرجو فقط برای پایهٔ یازدهم و دوازدهم فنی‌حرفه‌ای/کاردانش در سال تحصیلی جاری مجاز است.',
        showRetry: false,
        retryLabel: '',
      };
    case 'auth_failed':
      return {
        title: 'احراز هویت برقرار نشد',
        description:
          'نشست ورود منقضی شده یا سرویس SSO پاسخ نمی‌دهد. اگر تازه وارد شده‌اید، چند ثانیه صبر کنید و دوباره تلاش کنید؛ در صورت تکرار، یک‌بار از سامانه خارج و مجدد وارد شوید.',
        showRetry: true,
        retryLabel: 'تلاش مجدد',
      };
    case 'no_api':
      return {
        title: 'بارگذاری رابط کارورزی ناقص بود',
        description:
          'اجزای داخلی سامانه هنوز آماده نشده‌اند. صفحه را یک‌بار رفرش کنید؛ اگر خطا ماند، dev stack یا build را بررسی کنید.',
        showRetry: true,
        retryLabel: 'تلاش مجدد',
      };
    case 'error':
      return {
        title: 'خطا در آماده‌سازی نشست کارورزی',
        description:
          'اطلاعات کاربر از SSO دریافت شد اما بارگذاری پروفایل در رابط legacy ناموفق بود. لطفاً دوباره تلاش کنید.',
        showRetry: true,
        retryLabel: 'تلاش مجدد',
      };
    case 'exhausted':
    default:
      return {
        title: 'اتصال به سامانه برقرار نشد',
        description:
          'سرویس‌ها هنوز در حال بالا آمدن هستند یا session موقت قطع شده. لطفاً چند ثانیه صبر کنید و دوباره تلاش کنید.',
        showRetry: true,
        retryLabel: 'تلاش مجدد',
      };
  }
}

export function LegacyBootstrapLoader() {
  return (
    <Box
      dir="rtl"
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        bgcolor: 'background.default',
      }}
    >
      <CircularProgress size={36} />
      <Typography variant="body2" color="text.secondary">
        در حال ورود به سامانه کارورزی…
      </Typography>
    </Box>
  );
}

export function LegacyBootstrapRetry({
  reason,
  onRetry,
}: {
  reason?: BootstrapFailureKind;
  onRetry: () => void;
}) {
  const copy = bootstrapFailureCopy(reason);

  return (
    <Box
      dir="rtl"
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        px: 3,
        textAlign: 'center',
        bgcolor: 'background.default',
      }}
    >
      <Typography variant="h6" fontWeight={700}>
        {copy.title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 480, lineHeight: 1.8 }}>
        {copy.description}
      </Typography>
      {copy.showRetry ? (
        <Button variant="contained" onClick={onRetry}>
          {copy.retryLabel}
        </Button>
      ) : null}
    </Box>
  );
}

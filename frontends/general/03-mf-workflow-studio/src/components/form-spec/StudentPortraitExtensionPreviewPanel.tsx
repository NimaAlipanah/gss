/**
 * پیش‌نمایش بلوک تصویر پرسنلی (extensions.studentPortrait) در فرم‌ساز —
 * در ویزارد واقعی بالای فیلدهای sections رندر می‌شود؛ DynamicFormRenderer آن را نمی‌شناسد.
 *
 * منطق resolve با `studentPortraitExtension.ts` در mf-student-pre-registration همگام نگه دارید.
 */
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import { Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';

const ABSOLUTE_MAX_BYTES = 10 * 1024 * 1024;
const DEFAULT_ACCEPT = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';
const DEFAULT_MAX = 2 * 1024 * 1024;

function formatMaxForHint(maxBytes: number): string {
  const mb = maxBytes / (1024 * 1024);
  const kb = maxBytes / 1024;
  if (mb >= 1) {
    const r = Math.round(mb * 10) / 10;
    return `${r} مگابایت`;
  }
  return `${Math.round(kb)} کیلوبایت`;
}

function defaultHintFa(maxBytes: number): string {
  return `تصویر تمام‌رخ با پس‌زمینه روشن؛ فقط JPEG، PNG یا WebP — حداکثر ${formatMaxForHint(maxBytes)}.`;
}

function resolveStudentPortraitPreview(extRaw: unknown): {
  required: boolean;
  maxBytes: number;
  acceptAttr: string;
  titleFa: string;
  hintBody: string;
  lockedNoteFa: string;
} {
  const o =
    extRaw && typeof extRaw === 'object' && !Array.isArray(extRaw)
      ? (extRaw as Record<string, unknown>)
      : {};

  const required = o.required !== false;

  let maxBytes = DEFAULT_MAX;
  const b =
    typeof o.maxBytes === 'number' && Number.isFinite(o.maxBytes) && o.maxBytes > 0
      ? Math.floor(o.maxBytes)
      : null;
  const mb =
    typeof o.maxSizeMb === 'number' && Number.isFinite(o.maxSizeMb) && o.maxSizeMb > 0
      ? Math.round(o.maxSizeMb * 1024 * 1024)
      : null;
  if (b != null && mb != null) maxBytes = Math.min(b, mb, ABSOLUTE_MAX_BYTES);
  else if (b != null) maxBytes = Math.min(b, ABSOLUTE_MAX_BYTES);
  else if (mb != null) maxBytes = Math.min(mb, ABSOLUTE_MAX_BYTES);

  const acceptAttr =
    typeof o.accept === 'string' && o.accept.trim() ? o.accept.trim() : DEFAULT_ACCEPT;

  const titleFa =
    typeof o.titleFa === 'string' && o.titleFa.trim() ? o.titleFa.trim() : 'تصویر پرسنلی ۳×۴ دانش‌آموز';

  const hintFa =
    typeof o.hintFa === 'string' && o.hintFa.trim() ? o.hintFa.trim() : defaultHintFa(maxBytes);

  const lockedNoteFa =
    typeof o.lockedAfterSubmitNoteFa === 'string' && o.lockedAfterSubmitNoteFa.trim()
      ? o.lockedAfterSubmitNoteFa.trim()
      : 'پس از ثبت نهایی پرونده امکان تغییر نیست.';

  const hintBody =
    hintFa.includes(lockedNoteFa) || !lockedNoteFa.trim() ? hintFa : `${hintFa} ${lockedNoteFa}`.trim();

  return { required, maxBytes, acceptAttr, titleFa, hintBody, lockedNoteFa };
}

function safeParseExtensions(json: string): Record<string, unknown> {
  try {
    const v = JSON.parse(json || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export type StudentPortraitExtensionPreviewPanelProps = {
  extensionsJson: string;
};

export function StudentPortraitExtensionPreviewPanel({ extensionsJson }: StudentPortraitExtensionPreviewPanelProps) {
  const extRoot = safeParseExtensions(extensionsJson);
  const raw = extRoot.studentPortrait;
  const cfg = resolveStudentPortraitPreview(raw);

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
        borderRadius: 3,
        borderColor: 'rgba(37, 99, 235, 0.22)',
        bgcolor: 'rgba(248, 250, 255, 0.95)',
      }}
    >
      <Stack spacing={1.25}>
        <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1} sx={{ direction: 'rtl' }}>
          <Typography variant="subtitle1" fontWeight={900} color="primary.dark">
            {cfg.titleFa}
          </Typography>
          <Chip size="small" color="primary" variant="outlined" label="extensions.studentPortrait" sx={{ dir: 'ltr' }} />
          {cfg.required ? (
            <Chip size="small" color="error" variant="outlined" label="الزامی در ویزارد" />
          ) : (
            <Chip size="small" variant="outlined" label="اختیاری در ویزارد" />
          )}
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65, direction: 'rtl' }}>
          {cfg.hintBody}
        </Typography>

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          alignItems={{ xs: 'stretch', sm: 'flex-start' }}
          sx={{ direction: 'rtl', pt: 0.5 }}
        >
          <Box
            sx={{
              width: { xs: '100%', sm: 132 },
              maxWidth: { xs: 200, sm: 132 },
              mx: { xs: 'auto', sm: 0 },
              aspectRatio: '3/4',
              borderRadius: 2,
              border: '2px solid',
              borderColor: 'divider',
              bgcolor: 'grey.100',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Typography variant="caption" color="text.secondary" sx={{ px: 1, textAlign: 'center' }}>
              بدون تصویر
            </Typography>
          </Box>
          <Stack spacing={1} sx={{ flex: 1, minWidth: 0 }}>
            <Button variant="contained" size="small" startIcon={<PhotoCameraOutlinedIcon />} disabled>
              انتخاب و بارگذاری تصویر
            </Button>
            <Typography variant="caption" color="text.secondary" sx={{ direction: 'rtl' }}>
              در پیش‌نمایش فرم‌ساز آپلود واقعی انجام نمی‌شود؛ در ویزارد پیش‌ثبت‌نام برای والد فعال است.
            </Typography>
          </Stack>
        </Stack>

        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', direction: 'ltr', fontFamily: 'ui-monospace, monospace', mt: 0.5 }}
        >
          accept: {cfg.acceptAttr} — max: {formatMaxForHint(cfg.maxBytes)} ({cfg.maxBytes.toLocaleString('en-US')} bytes)
        </Typography>
      </Stack>
    </Paper>
  );
}

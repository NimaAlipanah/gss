import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Collapse,
  IconButton,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import {
  bootstrapInternshipConsentLocationTemplate,
  deleteHqConsentLocationTemplate,
  fetchRuntimeConsentLocationTemplate,
  putHqConsentLocationTemplate,
  type InternshipConsentLocationTemplate,
} from '../../api/consentLocationTemplate';
import { uploadInternshipFileToFava, resolveInternshipUploadBucket } from '../../config/fileUpload';
import { consentMetaFromFavaUpload } from '../../utils/internshipUploadedFile';
import { getInternshipUploadedFileDisplayUrl } from '../../utils/internshipUploadedFile';
import { useAuth } from '../../context/AuthContext';

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatUpdatedAt(value?: string): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
  } catch {
    return value;
  }
}

type Props = {
  canEdit: boolean;
  embedded?: boolean;
};

export function HqConsentLocationTemplateSection({ canEdit, embedded = true }: Props) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [template, setTemplate] = useState<InternshipConsentLocationTemplate | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const loadTemplate = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRuntimeConsentLocationTemplate();
      setTemplate(data);
      await bootstrapInternshipConsentLocationTemplate();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در بارگذاری فرم مرجع');
      setTemplate(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTemplate();
  }, [loadTemplate]);

  const displayUrl = template?.url ? getInternshipUploadedFileDisplayUrl(template.url) : null;

  const handlePickFile = async (file: File) => {
    if (!canEdit) return;
    if (String(file.type || '').toLowerCase() !== 'application/pdf') {
      setError('فقط فایل PDF قابل ثبت است.');
      return;
    }
    const personId = String(user?.id ?? '').trim();
    setUploading(true);
    setError(null);
    try {
      const favaDrivePath = resolveInternshipUploadBucket(personId);
      const { value } = await uploadInternshipFileToFava(file, personId);
      const meta = consentMetaFromFavaUpload(value, file, favaDrivePath);
      if (!meta.url) throw new Error('پاسخ آپلود فاقد آدرس فایل بود.');
      const saved = await putHqConsentLocationTemplate({
        name: meta.name || file.name || 'consent.pdf',
        size: Number(meta.size || file.size || 0),
        mimeType: meta.mimeType || 'application/pdf',
        url: meta.url,
        storageKey: meta.storageKey,
        favaDrivePath: meta.favaDrivePath,
        updatedBy: personId,
      });
      setTemplate(saved);
      setPreviewOpen(false);
      await bootstrapInternshipConsentLocationTemplate();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'بارگذاری فرم مرجع ناموفق بود');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemove = async () => {
    if (!canEdit || !template) return;
    setRemoving(true);
    setError(null);
    try {
      await deleteHqConsentLocationTemplate();
      setTemplate(null);
      setPreviewOpen(false);
      await bootstrapInternshipConsentLocationTemplate();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'حذف فرم مرجع ناموفق بود');
    } finally {
      setRemoving(false);
    }
  };

  const body = (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.75 }}>
        هنرجو قبل از بارگذاری رضایت‌نامه تکمیل‌شده، این فرم خام را از مرحلهٔ «رضایت‌نامه» در ثبت محل کارورزی
        مشاهده و دانلود می‌کند.
      </Typography>

      {error ? <Alert severity="error">{error}</Alert> : null}

      {loading ? (
        <Stack direction="row" gap={1} alignItems="center">
          <CircularProgress size={18} />
          <Typography variant="body2" color="text.secondary">
            در حال بارگذاری…
          </Typography>
        </Stack>
      ) : null}

      {!loading ? (
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2} alignItems={{ sm: 'center' }}>
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>
              فایل قابل قبول: PDF
            </Typography>
            <Typography variant="caption" color="text.secondary">
              در صورت جایگزینی، آخرین نسخهٔ ذخیره‌شده برای همهٔ هنرجویان مبنا قرار می‌گیرد.
            </Typography>
          </Box>
          <Button
            size="small"
            variant="outlined"
            startIcon={uploading ? <CircularProgress size={14} /> : <UploadFileOutlinedIcon />}
            disabled={!canEdit || uploading || removing}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? 'در حال بارگذاری…' : template ? 'جایگزینی فایل PDF' : 'انتخاب فایل PDF'}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handlePickFile(file);
            }}
          />
        </Stack>
      ) : null}

      {!loading && template ? (
        <Paper variant="outlined" sx={{ p: 2, bgcolor: 'success.50', borderColor: 'success.light' }}>
          <Stack spacing={1.25}>
            <Typography variant="subtitle2" fontWeight={700} color="success.dark">
              {template.name || 'consent.pdf'}
            </Typography>
            <Typography variant="caption" color="success.dark">
              حجم: {formatFileSize(template.size)} · آخرین بروزرسانی: {formatUpdatedAt(template.updatedAt)}
            </Typography>
            <Stack direction="row" gap={1} flexWrap="wrap">
              {displayUrl ? (
                <Button
                  size="small"
                  variant={previewOpen ? 'contained' : 'outlined'}
                  startIcon={<VisibilityOutlinedIcon />}
                  onClick={() => setPreviewOpen((open) => !open)}
                >
                  {previewOpen ? 'بستن پیش‌نمایش' : 'مشاهده'}
                </Button>
              ) : null}
              {displayUrl ? (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<DownloadOutlinedIcon />}
                  href={displayUrl}
                  target="_blank"
                  rel="noreferrer"
                  download={template.name || 'consent.pdf'}
                >
                  دانلود
                </Button>
              ) : null}
              <Button
                size="small"
                color="error"
                variant="outlined"
                startIcon={removing ? <CircularProgress size={14} /> : <DeleteOutlineOutlinedIcon />}
                disabled={!canEdit || removing || uploading}
                onClick={() => void handleRemove()}
              >
                حذف فایل
              </Button>
            </Stack>
            <Collapse in={previewOpen && !!displayUrl} unmountOnExit>
              <Paper
                variant="outlined"
                sx={{
                  mt: 1.5,
                  overflow: 'hidden',
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                }}
              >
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{ px: 1.5, py: 1, borderBottom: 1, borderColor: 'divider', bgcolor: 'grey.50' }}
                >
                  <Typography variant="subtitle2" fontWeight={700} noWrap sx={{ minWidth: 0 }}>
                    پیش‌نمایش: {template.name || 'consent.pdf'}
                  </Typography>
                  <IconButton size="small" aria-label="بستن پیش‌نمایش" onClick={() => setPreviewOpen(false)}>
                    <CloseOutlinedIcon fontSize="small" />
                  </IconButton>
                </Stack>
                <Box
                  component="iframe"
                  src={displayUrl ?? undefined}
                  title={template.name || 'consent.pdf'}
                  sx={{ display: 'block', width: '100%', height: { xs: '55vh', md: '70vh' }, border: 0, bgcolor: 'white' }}
                />
              </Paper>
            </Collapse>
          </Stack>
        </Paper>
      ) : null}

      {!loading && !template ? (
        <Alert severity="warning" variant="outlined">
          هنوز فرم مرجع رضایت‌نامه‌ای ثبت نشده است. تا زمان بارگذاری، هنرجو پیام «فرم مرجع توسط ستاد بارگذاری نشده» را می‌بیند.
        </Alert>
      ) : null}
    </Stack>
  );

  if (!embedded) return body;

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" gap={1} alignItems="center" sx={{ mb: 1.5 }}>
        <DescriptionOutlinedIcon fontSize="small" color="primary" />
        <Typography variant="subtitle1" fontWeight={800}>
          فرم خام رضایت‌نامه (ثبت محل کارورزی)
        </Typography>
      </Stack>
      {body}
    </Paper>
  );
}

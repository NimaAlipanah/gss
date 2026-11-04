import { useEffect, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  uploadFileToServer,
  shouldReadFileFieldAsText,
  effectiveMaxBytes,
  effectiveMaxFiles,
  resolveUploadBucket,
  normalizeUploadedFileList,
  resolveFileDisplayUrl,
  isImageUploadedFile,
  getFileServerBaseUrl,
  type UploadedFileValue,
  FileUploadError,
  type FileFieldLike,
} from '@integrated-systems/file-server-client';
import type { FormField } from '../../types';

type FieldLabelProps = {
  label: string;
  required?: boolean;
  description?: string;
  showStatus?: boolean;
  hasError?: boolean;
  isValid?: boolean;
};

export type DynamicFormFileFieldFactoryDeps = {
  Box: React.ComponentType<any>;
  Typography: React.ComponentType<any>;
  FormHelperText: React.ComponentType<any>;
  CircularProgress: React.ComponentType<any>;
  Button: React.ComponentType<any>;
  FieldLabel: (props: FieldLabelProps) => ReactNode;
};

function formatBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} مگابایت`;
  if (n >= 1024) return `${Math.round(n / 1024)} کیلوبایت`;
  return `${n} بایت`;
}

export function DynamicFormFileFieldFactory(deps: DynamicFormFileFieldFactoryDeps) {
  const { Box, Typography, FormHelperText, CircularProgress, Button, FieldLabel } = deps;

  return function DynamicFormFileField({
    field,
    fieldValue,
    isDisabled,
    hasError,
    error,
    commonLabelProps,
    getGridWidth,
    handleFieldChange,
    handleBlur,
    fileUploadBaseUrl,
    fileUploadPersonRandId,
    fileUploadBucket,
    fileUploadGetHeaders,
  }: {
    field: FormField;
    fieldValue: unknown;
    isDisabled: boolean;
    hasError: boolean;
    error: string | undefined;
    commonLabelProps: FieldLabelProps;
    getGridWidth: (field: FormField) => object;
    handleFieldChange: (field: FormField, value: unknown) => void;
    handleBlur: (field: FormField, value: unknown) => void;
    fileUploadBaseUrl?: string;
    fileUploadPersonRandId?: string;
    fileUploadBucket?: string;
    fileUploadGetHeaders?: () => Record<string, string>;
  }) {
    const readAsText = shouldReadFileFieldAsText(field as FileFieldLike);
    const baseUrl = getFileServerBaseUrl(fileUploadBaseUrl);

    const [pickedName, setPickedName] = useState<string | null>(null);
    const [sizeError, setSizeError] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [configError, setConfigError] = useState<string | null>(null);

    const ensureUploadConfig = () => {
      try {
        setConfigError(null);
        resolveUploadBucket({ personRandId: fileUploadPersonRandId, override: fileUploadBucket });
      } catch (err) {
        const msg =
          err instanceof FileUploadError
            ? err.message
            : 'پیکربندی آپلود فایل نامعتبر است.';
        setConfigError(msg);
        throw err;
      }
    };

    const textVal = typeof fieldValue === 'string' && readAsText ? fieldValue : '';
    const uploadedList = readAsText ? [] : normalizeUploadedFileList(fieldValue, baseUrl);
    const maxBytes = effectiveMaxBytes(field as FileFieldLike);
    const maxFiles = effectiveMaxFiles(field as FileFieldLike);

    useEffect(() => {
      if (readAsText && !textVal) setPickedName(null);
      if (!readAsText && uploadedList.length === 0) setPickedName(null);
    }, [readAsText, textVal, uploadedList.length]);

    const onPickText = (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      setSizeError(null);
      if (!file || isDisabled) return;
      if (maxBytes != null && file.size > maxBytes) {
        setSizeError(`حجم فایل از حد مجاز (${formatBytes(maxBytes)}) بیشتر است.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setPickedName(file.name);
        handleFieldChange(field, String(reader.result ?? ''));
      };
      reader.onerror = () => {
        setPickedName(null);
        handleFieldChange(field, '');
      };
      reader.readAsText(file, 'UTF-8');
    };

    const onPickUpload = async (e: ChangeEvent<HTMLInputElement>) => {
      const input = e.target;
      const files = input.files ? Array.from(input.files) : [];
      input.value = '';
      setSizeError(null);
      setUploadError(null);
      if (!files.length || isDisabled) return;

      const current = normalizeUploadedFileList(fieldValue, baseUrl);
      if (current.length + files.length > maxFiles) {
        setSizeError(`حداکثر ${maxFiles} فایل مجاز است.`);
        return;
      }

      const next: UploadedFileValue[] = field.multiple ? [...current] : [];
      setUploading(true);
      try {
        ensureUploadConfig();
        for (const file of files) {
          if (maxBytes != null && file.size > maxBytes) {
            throw new Error(`«${file.name}»: حجم بیش از ${formatBytes(maxBytes)}`);
          }
          const { value } = await uploadFileToServer({
            file,
            config: {
              baseUrl,
              personRandId: fileUploadPersonRandId,
              ...(fileUploadBucket ? { bucket: fileUploadBucket } : {}),
            },
            headers: fileUploadGetHeaders?.(),
          });
          if (field.multiple) next.push(value);
          else {
            next.length = 0;
            next.push(value);
          }
        }
        setPickedName(files.map((f) => f.name).join('، '));
        handleFieldChange(field, field.multiple ? next : next[0] ?? '');
      } catch (err) {
        setPickedName(null);
        setUploadError(
          err instanceof FileUploadError || err instanceof Error
            ? err.message
            : 'بارگذاری فایل ناموفق بود.',
        );
      } finally {
        setUploading(false);
      }
    };

    const clearAll = () => {
      setPickedName(null);
      setSizeError(null);
      setUploadError(null);
      handleFieldChange(field, field.multiple ? [] : '');
    };

    const showError = hasError || !!sizeError || !!uploadError || !!configError;
    const help = configError || uploadError || sizeError || error || field.helperText;
    const hasValue = readAsText ? Boolean(textVal) : uploadedList.length > 0;

    return (
      <Box sx={[getGridWidth(field), { display: 'flex', flexDirection: 'column', gap: 0.75 }]}>
        <Typography component="div" variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
          <FieldLabel {...commonLabelProps} />
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
          <Button component="label" variant="secondary" disabled={isDisabled || uploading}>
            {uploading ? (
              <>
                <CircularProgress size={18} sx={{ mr: 1 }} />
                در حال بارگذاری…
              </>
            ) : (
              field.placeholder ?? 'انتخاب فایل'
            )}
            <input
              type="file"
              hidden
              accept={field.accept}
              multiple={Boolean(field.multiple) && !readAsText}
              onChange={(e) => {
                if (readAsText) onPickText(e);
                else void onPickUpload(e);
              }}
              onBlur={() => handleBlur(field, fieldValue)}
            />
          </Button>
          {hasValue && !uploading ? (
            <Button type="button" variant="secondary" disabled={isDisabled} onClick={clearAll}>
              حذف فایل
            </Button>
          ) : null}
        </Box>
        {readAsText && pickedName && textVal ? (
          <Typography variant="caption" color="text.secondary" sx={{ direction: 'ltr', wordBreak: 'break-all' }}>
            {pickedName}
          </Typography>
        ) : null}
        {!readAsText &&
          uploadedList.map((item, idx) => {
            const href = resolveFileDisplayUrl(item.url, baseUrl);
            return (
              <Box
                key={`${item.url}-${idx}`}
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 1,
                  alignItems: 'center',
                  p: 1,
                  borderRadius: 1,
                  border: '1px solid',
                  borderColor: 'divider',
                }}
              >
                {isImageUploadedFile(item) ? (
                  <Box
                    component="img"
                    src={href}
                    alt={item.name}
                    sx={{ maxWidth: 120, maxHeight: 80, objectFit: 'contain' }}
                  />
                ) : null}
                <Typography
                  component="a"
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="body2"
                  sx={{ wordBreak: 'break-all' }}
                >
                  {item.name}
                </Typography>
                {field.multiple ? (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isDisabled}
                    onClick={() => {
                      const list = [...uploadedList];
                      list.splice(idx, 1);
                      handleFieldChange(field, list);
                    }}
                  >
                    حذف
                  </Button>
                ) : null}
              </Box>
            );
          })}
        {help ? <FormHelperText error={showError}>{help}</FormHelperText> : null}
      </Box>
    );
  };
}

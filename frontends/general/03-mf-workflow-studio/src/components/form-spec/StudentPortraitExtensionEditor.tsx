/**
 * ویرایش extensions.studentPortrait برای فرم اطلاعات دانش‌آموز (wizard_01)
 */
import { useMemo } from 'react';
import { Alert, FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';

type PortraitExt = {
  schemaVersion?: number;
  required?: boolean;
  maxSizeMb?: number;
  maxBytes?: number;
  accept?: string;
  titleFa?: string;
  hintFa?: string;
  lockedAfterSubmitNoteFa?: string;
  requiredErrorMessageFa?: string;
};

function safeParse(json: string): Record<string, unknown> {
  try {
    const v = JSON.parse(json || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function readPortrait(extRoot: Record<string, unknown>): PortraitExt {
  const raw = extRoot.studentPortrait;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return raw as PortraitExt;
}

function commit(extRoot: Record<string, unknown>, portrait: PortraitExt, stringify: (o: Record<string, unknown>) => void) {
  const next = { ...extRoot };
  const block: Record<string, unknown> = { schemaVersion: 1 };
  for (const [k, v] of Object.entries(portrait)) {
    if (k === 'schemaVersion') continue;
    if (v === undefined) continue;
    if (typeof v === 'string' && !v.trim()) continue;
    block[k] = v;
  }
  if (Object.keys(block).length <= 1) {
    delete next.studentPortrait;
  } else {
    next.studentPortrait = block;
  }
  stringify(next);
}

export type StudentPortraitExtensionEditorProps = {
  extensionsJson: string;
  onChangeExtensionsJson: (next: string) => void;
  disabled?: boolean;
};

export function StudentPortraitExtensionEditor({
  extensionsJson,
  onChangeExtensionsJson,
  disabled = false,
}: StudentPortraitExtensionEditorProps) {
  const extRoot = useMemo(() => safeParse(extensionsJson), [extensionsJson]);
  const p = useMemo(() => readPortrait(extRoot), [extRoot]);

  const push = (patch: Partial<PortraitExt>) => {
    const merged: PortraitExt = { ...p, ...patch };
    for (const k of Object.keys(patch) as (keyof PortraitExt)[]) {
      if (patch[k] === undefined) delete merged[k];
    }
    commit(extRoot, merged, (root) => {
      onChangeExtensionsJson(JSON.stringify(root, null, 2));
    });
  };

  const maxMbDisplay =
    p.maxSizeMb != null && Number.isFinite(p.maxSizeMb)
      ? String(p.maxSizeMb)
      : p.maxBytes != null && Number.isFinite(p.maxBytes) && p.maxBytes > 0
        ? String(Math.round((p.maxBytes / (1024 * 1024)) * 100) / 100)
        : '2';

  return (
    <Stack spacing={1.5} sx={{ mb: 2 }}>
      <Typography variant="subtitle2" fontWeight={800}>
        تصویر پرسنلی ۳×۴ (extensions.studentPortrait)
      </Typography>
      <Alert severity="info" sx={{ py: 0.75 }}>
        این بلوک فقط برای فرم <code>pre_registration.wizard_01_student_profile</code> توسط ویزارد خوانده می‌شود؛ فرمت، حجم و
        متن راهنما را اینجا تعیین کنید (معادل بخشی از همان فرم منتشرشده در موتور فلو).
      </Alert>
      <FormControlLabel
        control={
          <Switch
            checked={p.required !== false}
            disabled={disabled}
            onChange={(e) => push({ required: e.target.checked })}
          />
        }
        label="بارگذاری تصویر برای والد اجباری باشد"
      />
      <TextField
        size="small"
        label="حداکثر حجم (مگابایت)"
        type="number"
        disabled={disabled}
        value={maxMbDisplay}
        inputProps={{ min: 0.25, max: 10, step: 0.25, dir: 'ltr' }}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (!Number.isFinite(n) || n <= 0) {
            push({ maxSizeMb: undefined, maxBytes: undefined });
            return;
          }
          push({ maxSizeMb: n, maxBytes: undefined });
        }}
        helperText="در ویزارد و سرور با سقف امن قطع می‌شود (حداکثر ۱۰ مگابایت در کلاینت)."
      />
      <TextField
        size="small"
        label="accept (ویرگول‌جداشده، مثل input file)"
        disabled={disabled}
        value={p.accept ?? 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp'}
        onChange={(e) => push({ accept: e.target.value || undefined })}
        fullWidth
        inputProps={{ dir: 'ltr', spellCheck: false }}
      />
      <TextField
        size="small"
        label="عنوان کارت (titleFa)"
        disabled={disabled}
        value={p.titleFa ?? ''}
        onChange={(e) => push({ titleFa: e.target.value || undefined })}
        fullWidth
        inputProps={{ dir: 'rtl' }}
      />
      <TextField
        size="small"
        label="راهنمای زیر عنوان (hintFa)"
        disabled={disabled}
        value={p.hintFa ?? ''}
        onChange={(e) => push({ hintFa: e.target.value || undefined })}
        fullWidth
        multiline
        minRows={2}
        inputProps={{ dir: 'rtl' }}
      />
      <TextField
        size="small"
        label="یادداشت قفل بعد از نهایی (lockedAfterSubmitNoteFa)"
        disabled={disabled}
        value={p.lockedAfterSubmitNoteFa ?? ''}
        onChange={(e) => push({ lockedAfterSubmitNoteFa: e.target.value || undefined })}
        fullWidth
        inputProps={{ dir: 'rtl' }}
      />
      <TextField
        size="small"
        label="پیام خطا در صورت نبود تصویر (requiredErrorMessageFa)"
        disabled={disabled}
        value={p.requiredErrorMessageFa ?? ''}
        onChange={(e) => push({ requiredErrorMessageFa: e.target.value || undefined })}
        fullWidth
        inputProps={{ dir: 'rtl' }}
      />
    </Stack>
  );
}

/**
 * ویرایش extensions.shahedEthicalCharter — وقتی این کلید در extensions باشد (مثل فرم منشور در ویزارد).
 */
import { useMemo } from 'react';
import { Alert, Stack, TextField, Typography } from '@mui/material';

function safeParse(json: string): Record<string, unknown> {
  try {
    const v = JSON.parse(json || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

type CharterExt = {
  schemaVersion?: number;
  textPrimary?: string;
  textMiddleFirst?: string;
  textMiddleSecond?: string;
  checkboxParentLabelFa?: string;
  checkboxStudentLabelFa?: string;
  receiptSignatureIntroFa?: string;
};

function readCharter(extRoot: Record<string, unknown>): CharterExt {
  const raw = extRoot.shahedEthicalCharter;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return raw as CharterExt;
}

function commit(
  extRoot: Record<string, unknown>,
  charter: CharterExt,
  onChange: (root: Record<string, unknown>) => void,
) {
  const next = { ...extRoot };
  const block: Record<string, unknown> = { schemaVersion: 1 };
  for (const [k, v] of Object.entries(charter)) {
    if (k === 'schemaVersion') continue;
    if (v === undefined) continue;
    if (typeof v === 'string' && !v.trim()) continue;
    block[k] = v;
  }
  if (Object.keys(block).length <= 1) {
    delete next.shahedEthicalCharter;
  } else {
    next.shahedEthicalCharter = block;
  }
  onChange(next);
}

export type ShahedEthicalCharterExtensionEditorProps = {
  extensionsJson: string;
  onChangeExtensionsJson: (next: string) => void;
  disabled?: boolean;
};

export function ShahedEthicalCharterExtensionEditor({
  extensionsJson,
  onChangeExtensionsJson,
  disabled = false,
}: ShahedEthicalCharterExtensionEditorProps) {
  const extRoot = useMemo(() => safeParse(extensionsJson), [extensionsJson]);
  const c = useMemo(() => readCharter(extRoot), [extRoot]);

  const push = (patch: Partial<CharterExt>) => {
    const merged: CharterExt = { ...c, ...patch };
    for (const k of Object.keys(patch) as (keyof CharterExt)[]) {
      if (patch[k] === undefined) delete merged[k];
    }
    commit(extRoot, merged, (root) => onChangeExtensionsJson(JSON.stringify(root, null, 2)));
  };

  return (
    <Stack spacing={1.5} sx={{ mb: 2 }}>
      <Typography variant="subtitle2" fontWeight={800}>
        منشور اخلاقی شاهد (extensions.shahedEthicalCharter)
      </Typography>
      <Alert severity="info" sx={{ py: 0.75 }}>
        سه متن زیر به‌ترتیب برای مقاطع <strong>ابتدایی</strong>، <strong>متوسطه اول</strong> و{' '}
        <strong>متوسطه دوم</strong> در ویزارد (مسیر شاهد) و رسید چاپی استفاده می‌شود. می‌توانید متن رسمی را اینجا
        جایگذاری کنید.
      </Alert>
      <TextField
        size="small"
        label="متن دوره ابتدایی (textPrimary)"
        disabled={disabled}
        value={c.textPrimary ?? ''}
        onChange={(e) => push({ textPrimary: e.target.value || undefined })}
        fullWidth
        multiline
        minRows={8}
        inputProps={{ dir: 'rtl' }}
      />
      <TextField
        size="small"
        label="متن متوسطه اول (textMiddleFirst)"
        disabled={disabled}
        value={c.textMiddleFirst ?? ''}
        onChange={(e) => push({ textMiddleFirst: e.target.value || undefined })}
        fullWidth
        multiline
        minRows={8}
        inputProps={{ dir: 'rtl' }}
      />
      <TextField
        size="small"
        label="متن متوسطه دوم (textMiddleSecond)"
        disabled={disabled}
        value={c.textMiddleSecond ?? ''}
        onChange={(e) => push({ textMiddleSecond: e.target.value || undefined })}
        fullWidth
        multiline
        minRows={8}
        inputProps={{ dir: 'rtl' }}
      />
      <TextField
        size="small"
        label="برچسب چک والد (checkboxParentLabelFa)"
        disabled={disabled}
        value={c.checkboxParentLabelFa ?? ''}
        onChange={(e) => push({ checkboxParentLabelFa: e.target.value || undefined })}
        fullWidth
        multiline
        minRows={2}
        inputProps={{ dir: 'rtl' }}
      />
      <TextField
        size="small"
        label="برچسب چک دانش‌آموز (checkboxStudentLabelFa)"
        disabled={disabled}
        value={c.checkboxStudentLabelFa ?? ''}
        onChange={(e) => push({ checkboxStudentLabelFa: e.target.value || undefined })}
        fullWidth
        multiline
        minRows={2}
        inputProps={{ dir: 'rtl' }}
      />
      <TextField
        size="small"
        label="یادداشت اختیاری بالای بخش امضای رسید (receiptSignatureIntroFa)"
        disabled={disabled}
        value={c.receiptSignatureIntroFa ?? ''}
        onChange={(e) => push({ receiptSignatureIntroFa: e.target.value || undefined })}
        fullWidth
        multiline
        minRows={2}
        inputProps={{ dir: 'rtl' }}
      />
    </Stack>
  );
}

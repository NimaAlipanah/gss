import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Box,
  Checkbox,
  FormControlLabel,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { getByPath } from './defaultValueSource';
import type { FormFieldExtensionRef, ShahedCharterBand } from './formFieldExtensionRef';
import {
  bandTitleFa,
  defaultCharterCheckboxParentLabel,
  defaultCharterCheckboxStudentLabel,
  isShahedCharterPlaceholderBody,
  resolveShahedCharterBodyFromExtension,
  shahedCharterBandFromGradeValue,
} from './shahedEthicalCharterBody';

export type InfoFieldForExtension = {
  id: string;
  label: string;
  description?: string;
  extensionRef?: FormFieldExtensionRef;
};

export type RenderInfoExtensionFieldProps = {
  field: InfoFieldForExtension;
  extensions: Record<string, unknown> | undefined;
  values: Record<string, unknown>;
  formDir: 'ltr' | 'rtl';
};

function resolveExtensionRefContent(
  ref: FormFieldExtensionRef,
  extensions: Record<string, unknown> | undefined,
  values: Record<string, unknown>,
  bandOverride: ShahedCharterBand | null,
): { node: ReactNode } {
  const extRoot = extensions;

  if (ref.kind === 'extensionText') {
    const v = getByPath(extRoot, ref.path);
    const text = v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v);
    const body = text.trim() || ref.emptyMessage || '—';
    return {
      node: (
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.75, textAlign: 'justify' }}>
          {body}
        </Typography>
      ),
    };
  }

  if (ref.kind === 'extensionJson') {
    const v = getByPath(extRoot, ref.path);
    const pretty = v === undefined ? '—' : JSON.stringify(v, null, 2);
    return {
      node: (
        <Box
          component="pre"
          sx={{
            m: 0,
            p: 1,
            fontSize: 11,
            fontFamily: 'ui-monospace, monospace',
            direction: 'ltr',
            textAlign: 'left',
            overflow: 'auto',
            maxHeight: 280,
          }}
        >
          {pretty}
        </Box>
      ),
    };
  }

  const raw = extRoot?.shahedEthicalCharter;
  const band: ShahedCharterBand =
    bandOverride ??
    ref.band ??
    (ref.bandFromFieldId ? shahedCharterBandFromGradeValue(values[ref.bandFromFieldId]) : 'PRIMARY');
  const body = resolveShahedCharterBodyFromExtension(raw, band);
  const placeholder = isShahedCharterPlaceholderBody(body, band);
  const extObj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const parentLabel =
    typeof extObj.checkboxParentLabelFa === 'string' && extObj.checkboxParentLabelFa.trim()
      ? extObj.checkboxParentLabelFa.trim()
      : defaultCharterCheckboxParentLabel();
  const studentLabel =
    typeof extObj.checkboxStudentLabelFa === 'string' && extObj.checkboxStudentLabelFa.trim()
      ? extObj.checkboxStudentLabelFa.trim()
      : defaultCharterCheckboxStudentLabel();

  const bodyBlock = (
    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1, maxHeight: 'min(55vh, 520px)', overflow: 'auto' }}>
      <Typography
        component="div"
        variant="body2"
        sx={{
          whiteSpace: 'pre-wrap',
          lineHeight: 1.85,
          textAlign: 'justify',
          color: placeholder ? 'text.secondary' : undefined,
        }}
      >
        {placeholder
          ? 'تا وقتی متن رسمی در extensions ذخیره نشود، این نما فقط راهنماست. فیلدهای textPrimary / textMiddleFirst / textMiddleSecond را پر کنید.'
          : body}
      </Typography>
    </Paper>
  );

  const checkboxes =
    ref.showCharterConfirmationPreview === true ? (
      <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1, bgcolor: 'rgba(37,99,235,0.04)' }}>
        <Stack spacing={1}>
          <FormControlLabel
            sx={{ alignItems: 'flex-start', mr: 0 }}
            control={<Checkbox checked disabled size="small" />}
            label={<Typography variant="body2">{parentLabel}</Typography>}
          />
          <FormControlLabel
            sx={{ alignItems: 'flex-start', mr: 0 }}
            control={<Checkbox checked={false} disabled size="small" />}
            label={<Typography variant="body2">{studentLabel}</Typography>}
          />
        </Stack>
      </Paper>
    ) : null;

  return {
    node: (
      <Stack spacing={1.5}>
        {bodyBlock}
        {checkboxes}
      </Stack>
    ),
  };
}

export function RenderInfoExtensionField({ field, extensions, values, formDir }: RenderInfoExtensionFieldProps) {
  const ref = field.extensionRef;
  if (!ref) return null;

  const needsBand = ref.kind === 'shahedEthicalCharter' && ref.showBandSelector === true;
  const [bandSel, setBandSel] = useState<ShahedCharterBand>(
    ref.kind === 'shahedEthicalCharter' ? (ref.band ?? 'PRIMARY') : 'PRIMARY',
  );

  const { node } = useMemo(
    () => resolveExtensionRefContent(ref, extensions, values, needsBand ? bandSel : null),
    [ref, extensions, values, needsBand, bandSel],
  );

  return (
    <Box sx={{ width: '100%' }} dir={formDir}>
      {field.label ? (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
          {field.label}
        </Typography>
      ) : null}
      {needsBand ? (
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
          <Typography variant="caption" color="text.secondary">
            مقطع پیش‌نمایش: <strong>{bandTitleFa(bandSel)}</strong>
          </Typography>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={bandSel}
            onChange={(_, v) => v && setBandSel(v)}
            sx={{ '& .MuiToggleButton-root': { px: 1, py: 0.25, fontSize: 11 } }}
          >
            <ToggleButton value="PRIMARY">ابتدایی</ToggleButton>
            <ToggleButton value="MIDDLE_FIRST">متوسطه اول</ToggleButton>
            <ToggleButton value="MIDDLE_SECOND">متوسطه دوم</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
      ) : null}
      {node}
      {field.description ? (
        <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
          {field.description}
        </Typography>
      ) : null}
    </Box>
  );
}

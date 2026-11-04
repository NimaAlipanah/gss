/**
 * ویرایشگر بصری آرایهٔ criteria داخل extensions.formScoring (یا shahedScoring قدیمی) — همگام با JSON کامل extensions.
 */

import { useMemo, useCallback, useRef, useState } from 'react';
import {
  FORM_SCORING_SPEC_EXTENSION_KEY,
  getFormScoringSpecBlockFromExtensions,
  resolveFormScoringSpecExtensionKey,
} from '@integrated-systems/form-scoring-core';
import {
  Alert,
  Autocomplete,
  Button,
  FormControlLabel,
  IconButton,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';

const INPUT_UNITS = [
  { value: 'DISCRETE', label: 'DISCRETE (تعداد/واحد گسسته)' },
  { value: 'MONTH', label: 'MONTH (ماه)' },
  { value: 'DAY', label: 'DAY (روز)' },
  { value: 'HOUR_WEEK', label: 'HOUR_WEEK (ساعت/هفته)' },
  { value: 'GPA_TENTH', label: 'GPA_TENTH (معدل)' },
  { value: 'CUSTOM', label: 'CUSTOM' },
] as const;

/** بخش‌های رایج در اسپک کاغذی شاهد؛ امکان ورود دستی sectionId هم هست */
/** پیشنهادهای انتخابی برای attachmentAccept (هر مورد جدا؛ در JSON با ویرگول چسبانده می‌شود) */
const ATTACHMENT_ACCEPT_SUGGESTIONS: string[] = [
  '.pdf',
  'application/pdf',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.heic',
  '.heif',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/*',
];

function parseAcceptTokens(raw: string | undefined): string[] {
  if (!raw || !String(raw).trim()) return [];
  return String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function humanSizeFromBytes(bytes: number): string {
  const kb = bytes / 1024;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) {
    const rounded = Math.round(mb * 100) / 100;
    return `${rounded} مگابایت (${Math.round(kb)} کیلوبایت)`;
  }
  if (kb >= 1) return `${Math.round(kb)} کیلوبایت`;
  return `${bytes} بایت`;
}

const SECTION_PRESETS = [
  'family_quota',
  'service_front',
  'zones_post_war',
  'relatives',
  'quran',
  'quran_nahj',
  'cultural_sci',
  'parent_service',
  'shahed_plan_past',
  'shahed_current',
  'isargaran_current',
  'isargaran_past',
  'special',
  'academic_score',
  'demographics',
  'academic',
  'contests',
  'duty',
  'leadership',
  'conduct',
];

export type FormScoringCriterionDraft = {
  id: string;
  sectionId: string;
  labelFa: string;
  pointsPerUnit: number;
  maxUnits?: number;
  maxLinePoints?: number;
  inputUnit: string;
  attachmentMaxBytes?: number;
  attachmentMaxFiles?: number;
  /** مانند accept در HTML، با ویرگول */
  attachmentAccept?: string;
  documentRequired: boolean;
  inquiryLocked: boolean;
};

function safeJsonParse(input: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(input || '{}') };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'parse error' };
  }
}

function normalizeCriterion(raw: unknown): FormScoringCriterionDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const id = String(o.id ?? '').trim();
  if (!id) return null;
  const ppu = Number(o.pointsPerUnit);
  return {
    id,
    sectionId: String(o.sectionId ?? '').trim() || 'family_quota',
    labelFa: String(o.labelFa ?? ''),
    pointsPerUnit: Number.isFinite(ppu) ? ppu : 0,
    maxUnits: o.maxUnits != null && Number.isFinite(Number(o.maxUnits)) ? Number(o.maxUnits) : undefined,
    maxLinePoints:
      o.maxLinePoints != null && Number.isFinite(Number(o.maxLinePoints))
        ? Number(o.maxLinePoints)
        : undefined,
    inputUnit: String(o.inputUnit ?? 'DISCRETE'),
    attachmentMaxBytes:
      o.attachmentMaxBytes != null && Number.isFinite(Number(o.attachmentMaxBytes))
        ? Number(o.attachmentMaxBytes)
        : undefined,
    attachmentMaxFiles:
      o.attachmentMaxFiles != null && Number.isFinite(Number(o.attachmentMaxFiles))
        ? Math.max(0, Math.floor(Number(o.attachmentMaxFiles)))
        : undefined,
    attachmentAccept:
      typeof o.attachmentAccept === 'string' && o.attachmentAccept.trim()
        ? o.attachmentAccept.trim()
        : undefined,
    documentRequired: Boolean(o.documentRequired),
    inquiryLocked: Boolean(o.inquiryLocked),
  };
}

function serializeCriterion(c: FormScoringCriterionDraft): Record<string, unknown> {
  const o: Record<string, unknown> = {
    id: c.id,
    sectionId: c.sectionId.trim() || 'family_quota',
    labelFa: c.labelFa,
    pointsPerUnit: c.pointsPerUnit,
    inputUnit: c.inputUnit,
  };
  if (c.maxUnits != null && Number.isFinite(c.maxUnits)) o.maxUnits = c.maxUnits;
  if (c.maxLinePoints != null && Number.isFinite(c.maxLinePoints)) o.maxLinePoints = c.maxLinePoints;
  if (c.attachmentMaxBytes != null && Number.isFinite(c.attachmentMaxBytes))
    o.attachmentMaxBytes = Math.max(0, Math.floor(c.attachmentMaxBytes));
  if (c.attachmentMaxFiles != null && Number.isFinite(c.attachmentMaxFiles))
    o.attachmentMaxFiles = Math.max(0, Math.floor(c.attachmentMaxFiles));
  if (c.attachmentAccept != null && String(c.attachmentAccept).trim())
    o.attachmentAccept = String(c.attachmentAccept).trim();
  if (c.documentRequired) o.documentRequired = true;
  if (c.inquiryLocked) o.inquiryLocked = true;
  return o;
}

function applyCriteriaToExtensionsJson(extensionsJson: string, criteria: FormScoringCriterionDraft[]): string {
  const p = safeJsonParse(extensionsJson);
  if (!p.ok) return extensionsJson;
  const root = p.value as Record<string, unknown>;
  const key = resolveFormScoringSpecExtensionKey(root) ?? FORM_SCORING_SPEC_EXTENSION_KEY;
  const existing = root[key];
  if (!existing || typeof existing !== 'object') {
    root[key] = {
      schemaVersion: 2,
      criteria: criteria.map(serializeCriterion),
      capGroups: [],
      referenceImages: [],
    };
    return JSON.stringify(root, null, 2);
  }
  const block = { ...(existing as Record<string, unknown>) };
  block.criteria = criteria.map(serializeCriterion);
  root[key] = block;
  return JSON.stringify(root, null, 2);
}

function nextNewCriterionId(existing: FormScoringCriterionDraft[]): string {
  let maxN = 0;
  for (const c of existing) {
    const m = /^row_(\d+)$/i.exec(c.id.trim());
    if (m) maxN = Math.max(maxN, Number(m[1]));
  }
  return `row_${String(maxN + 1).padStart(2, '0')}`;
}

export type FormScoringCriteriaEditorProps = {
  extensionsJson: string;
  onChangeExtensionsJson: (next: string) => void;
  disabled?: boolean;
};

export function FormScoringCriteriaEditor({
  extensionsJson,
  onChangeExtensionsJson,
  disabled = false,
}: FormScoringCriteriaEditorProps) {
  /** واحد نمایش حجم فایل در جدول (در JSON همچنان بایت ذخیره می‌شود) */
  const [fileSizeUnitByRowId, setFileSizeUnitByRowId] = useState<Record<string, 'KB' | 'MB'>>({});

  const parseResult = useMemo(() => {
    const p = safeJsonParse(extensionsJson);
    if (!p.ok)
      return { kind: 'invalid_json' as const, error: p.error, criteria: [] as FormScoringCriterionDraft[] };
    const root = p.value as Record<string, unknown>;
    const block = getFormScoringSpecBlockFromExtensions(root);
    if (!block || typeof block !== 'object')
      return { kind: 'no_block' as const, error: null as string | null, criteria: [] as FormScoringCriterionDraft[] };
    const cr = (block as { criteria?: unknown }).criteria;
    if (!Array.isArray(cr))
      return {
        kind: 'bad_criteria' as const,
        error: 'criteria در بلوک formScoring / shahedScoring باید آرایه باشد',
        criteria: [],
      };
    const criteria = cr.map(normalizeCriterion).filter(Boolean) as FormScoringCriterionDraft[];
    return { kind: 'ok' as const, error: null as string | null, criteria };
  }, [extensionsJson]);

  const extensionsRef = useRef(extensionsJson);
  extensionsRef.current = extensionsJson;

  const commit = useCallback(
    (nextCriteria: FormScoringCriterionDraft[]) => {
      onChangeExtensionsJson(applyCriteriaToExtensionsJson(extensionsRef.current, nextCriteria));
    },
    [onChangeExtensionsJson],
  );

  const updateRow = useCallback(
    (index: number, patch: Partial<FormScoringCriterionDraft>) => {
      const list = [...parseResult.criteria];
      const cur = list[index];
      if (!cur) return;
      list[index] = { ...cur, ...patch };
      commit(list);
    },
    [parseResult.criteria, commit],
  );

  const removeRow = useCallback(
    (index: number) => {
      commit(parseResult.criteria.filter((_, i) => i !== index));
    },
    [parseResult.criteria, commit],
  );

  const addRow = useCallback(() => {
    const id = nextNewCriterionId(parseResult.criteria);
    const next: FormScoringCriterionDraft = {
      id,
      sectionId: 'family_quota',
      labelFa: '',
      pointsPerUnit: 0,
      maxUnits: 1,
      inputUnit: 'DISCRETE',
      documentRequired: false,
      inquiryLocked: false,
    };
    commit([...parseResult.criteria, next]);
  }, [parseResult.criteria, commit]);

  const moveRow = useCallback(
    (from: number, dir: -1 | 1) => {
      const to = from + dir;
      if (to < 0 || to >= parseResult.criteria.length) return;
      const list = [...parseResult.criteria];
      const [x] = list.splice(from, 1);
      list.splice(to, 0, x);
      commit(list);
    },
    [parseResult.criteria, commit],
  );

  const seedEmptyBlock = useCallback(() => {
    const p = safeJsonParse(extensionsJson);
    const root = p.ok && typeof p.value === 'object' && p.value !== null
      ? { ...(p.value as Record<string, unknown>) }
      : {};
    root[FORM_SCORING_SPEC_EXTENSION_KEY] = {
      schemaVersion: 2,
      title: '',
      description: '',
      documentPolicy: {
        maxAttachmentBytes: 5242880,
        requireDocumentWhenQuantityPositive: true,
      },
      capGroups: [],
      criteria: [],
      referenceImages: [],
    };
    onChangeExtensionsJson(JSON.stringify(root, null, 2));
  }, [extensionsJson, onChangeExtensionsJson]);

  if (parseResult.kind === 'invalid_json') {
    return (
      <Alert severity="warning" sx={{ mb: 2 }}>
        تا وقتی JSON extensions نامعتبر است، ویرایشگر بصری غیرفعال است: {parseResult.error}
      </Alert>
    );
  }

  if (parseResult.kind === 'no_block') {
    return (
      <Stack spacing={1.5} sx={{ mb: 2 }}>
        <Typography variant="body2" color="text.secondary">
          بلوک <code>formScoring</code> (یا <code>shahedScoring</code> قدیمی) در extensions وجود ندارد. برای ویرایش بصری
          معیارها ابتدا آن را اضافه کنید.
        </Typography>
        <Button variant="outlined" size="small" startIcon={<AddIcon />} disabled={disabled} onClick={seedEmptyBlock}>
          افزودن قالب خالی formScoring
        </Button>
      </Stack>
    );
  }

  if (parseResult.kind === 'bad_criteria') {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {parseResult.error}
      </Alert>
    );
  }

  const { criteria } = parseResult;

  return (
    <Stack spacing={1.5} sx={{ mb: 2 }}>
      <datalist id="shahed-section-presets">
        {SECTION_PRESETS.map((sid) => (
          <option key={sid} value={sid} />
        ))}
      </datalist>
      <datalist id="shahed-input-units">
        {INPUT_UNITS.map((u) => (
          <option key={u.value} value={u.value} />
        ))}
      </datalist>
      <Stack direction="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography variant="body2" color="text.secondary">
          هر سطر یک معیار در <code>criteria</code>؛ ذخیرهٔ فرم، همین JSON را به‌روز می‌کند.
        </Typography>
        <Button variant="contained" size="small" startIcon={<AddIcon />} disabled={disabled} onClick={addRow}>
          سطر جدید
        </Button>
      </Stack>

      <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 560, direction: 'ltr' }}>
        <Table size="small" stickyHeader sx={{ minWidth: 1480 }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 800, bgcolor: 'action.hover' }}>
                <Tooltip title="کلید یکتا در JSON: id" arrow>
                  <span>شناسه ردیف</span>
                </Tooltip>
              </TableCell>
              <TableCell sx={{ fontWeight: 800, bgcolor: 'action.hover' }}>
                <Tooltip title="sectionId — گروه‌بندی در UI" arrow>
                  <span>بخش</span>
                </Tooltip>
              </TableCell>
              <TableCell sx={{ fontWeight: 800, bgcolor: 'action.hover', minWidth: 200 }}>
                <Tooltip title="labelFa" arrow>
                  <span>عنوان فارسی</span>
                </Tooltip>
              </TableCell>
              <TableCell sx={{ fontWeight: 800, bgcolor: 'action.hover' }} align="right">
                <Tooltip title="pointsPerUnit" arrow>
                  <span>امتیاز به‌ازای واحد</span>
                </Tooltip>
              </TableCell>
              <TableCell sx={{ fontWeight: 800, bgcolor: 'action.hover' }} align="right">
                <Tooltip title="maxUnits — حداکثر مقداری که کاربر در ویزارد برای این ردیف می‌تواند وارد کند" arrow>
                  <span>سقف مقدار ورودی</span>
                </Tooltip>
              </TableCell>
              <TableCell sx={{ fontWeight: 800, bgcolor: 'action.hover' }} align="right">
                <Tooltip title="maxLinePoints — سقف امتیاز همان ردیف پس از ضرب در مقدار (جدا از سقف گروهی capGroups)" arrow>
                  <span>سقف امتیاز ردیف</span>
                </Tooltip>
              </TableCell>
              <TableCell sx={{ fontWeight: 800, bgcolor: 'action.hover' }}>
                <Tooltip title="inputUnit — مثلاً DISCRETE" arrow>
                  <span>واحد شمارش</span>
                </Tooltip>
              </TableCell>
              <TableCell sx={{ fontWeight: 800, bgcolor: 'action.hover' }} align="center">
                <Tooltip
                  title="attachmentMaxBytes در JSON؛ اینجا بر حسب مگابایت یا کیلوبایت وارد کنید. خالی = همان سند documentPolicy"
                  arrow
                >
                  <span>حداکثر حجم فایل</span>
                </Tooltip>
              </TableCell>
              <TableCell sx={{ fontWeight: 800, bgcolor: 'action.hover' }} align="right">
                <Tooltip title="attachmentMaxFiles" arrow>
                  <span>حداکثر تعداد فایل</span>
                </Tooltip>
              </TableCell>
              <TableCell sx={{ fontWeight: 800, bgcolor: 'action.hover', minWidth: 280 }}>
                <Tooltip title="attachmentAccept — پسوند یا MIME؛ در JSON با ویرگول" arrow>
                  <span>فرمت‌های مجاز فایل</span>
                </Tooltip>
              </TableCell>
              <TableCell sx={{ fontWeight: 800, bgcolor: 'action.hover', textAlign: 'center' }}>
                مدرک الزامی
              </TableCell>
              <TableCell sx={{ fontWeight: 800, bgcolor: 'action.hover', textAlign: 'center' }}>
                فقط استعلام
              </TableCell>
              <TableCell sx={{ fontWeight: 800, bgcolor: 'action.hover', width: 120 }} align="center">
                ترتیب / حذف
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {criteria.length === 0 ? (
              <TableRow>
                <TableCell colSpan={13}>
                  <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                    هنوز معیاری نیست — «سطر جدید» بزنید یا از JSON تب دیگر بچسبانید.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              criteria.map((row, index) => (
                <TableRow key={`${row.id}__${index}`} hover>
                  <TableCell sx={{ verticalAlign: 'top', pt: 1 }}>
                    <TextField
                      size="small"
                      value={row.id}
                      disabled={disabled}
                      onChange={(e) => updateRow(index, { id: e.target.value })}
                      sx={{ width: 120 }}
                      inputProps={{ dir: 'ltr', style: { fontFamily: 'monospace', fontSize: 12 } }}
                    />
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', pt: 1 }}>
                    <TextField
                      size="small"
                      value={row.sectionId}
                      disabled={disabled}
                      onChange={(e) => updateRow(index, { sectionId: e.target.value.trim() || 'family_quota' })}
                      sx={{ width: 168 }}
                      placeholder="family_quota"
                      inputProps={{ dir: 'ltr', list: 'shahed-section-presets', spellCheck: false }}
                    />
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', pt: 1 }}>
                    <TextField
                      size="small"
                      fullWidth
                      multiline
                      minRows={2}
                      value={row.labelFa}
                      disabled={disabled}
                      onChange={(e) => updateRow(index, { labelFa: e.target.value })}
                      inputProps={{ dir: 'rtl', style: { textAlign: 'right' } }}
                    />
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', pt: 1 }}>
                    <TextField
                      size="small"
                      type="number"
                      value={row.pointsPerUnit}
                      disabled={disabled}
                      onChange={(e) => updateRow(index, { pointsPerUnit: Number(e.target.value) || 0 })}
                      sx={{ width: 88 }}
                      inputProps={{ dir: 'ltr', step: 'any' }}
                    />
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', pt: 1 }}>
                    <TextField
                      size="small"
                      type="number"
                      value={row.maxUnits ?? ''}
                      disabled={disabled}
                      placeholder="—"
                      onChange={(e) => {
                        const v = e.target.value;
                        updateRow(index, {
                          maxUnits: v === '' ? undefined : Math.max(0, Math.floor(Number(v) || 0)),
                        });
                      }}
                      sx={{ width: 72 }}
                      inputProps={{ dir: 'ltr', min: 0 }}
                    />
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', pt: 1 }}>
                    <TextField
                      size="small"
                      type="number"
                      value={row.maxLinePoints ?? ''}
                      disabled={disabled}
                      placeholder="—"
                      onChange={(e) => {
                        const v = e.target.value;
                        updateRow(index, {
                          maxLinePoints: v === '' ? undefined : Math.max(0, Number(v) || 0),
                        });
                      }}
                      sx={{ width: 80 }}
                      inputProps={{ dir: 'ltr', min: 0 }}
                    />
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', pt: 1 }}>
                    <TextField
                      size="small"
                      value={row.inputUnit}
                      disabled={disabled}
                      onChange={(e) =>
                        updateRow(index, { inputUnit: e.target.value.trim().toUpperCase() || 'DISCRETE' })
                      }
                      sx={{ width: 200 }}
                      placeholder="DISCRETE"
                      inputProps={{ dir: 'ltr', list: 'shahed-input-units', spellCheck: false }}
                    />
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', pt: 1 }}>
                    {(() => {
                      const unit = fileSizeUnitByRowId[row.id] ?? 'MB';
                      const displayValue =
                        row.attachmentMaxBytes == null
                          ? ''
                          : unit === 'MB'
                            ? row.attachmentMaxBytes / (1024 * 1024)
                            : row.attachmentMaxBytes / 1024;
                      return (
                        <Stack spacing={0.5} alignItems="stretch" sx={{ minWidth: 128 }}>
                          <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={unit}
                            disabled={disabled}
                            onChange={(_, v: 'KB' | 'MB' | null) => {
                              if (v) setFileSizeUnitByRowId((p) => ({ ...p, [row.id]: v }));
                            }}
                            sx={{ alignSelf: 'center' }}
                          >
                            <ToggleButton value="MB" sx={{ px: 1, py: 0.2, fontSize: 10 }}>
                              مگابایت
                            </ToggleButton>
                            <ToggleButton value="KB" sx={{ px: 1, py: 0.2, fontSize: 10 }}>
                              کیلوبایت
                            </ToggleButton>
                          </ToggleButtonGroup>
                          <TextField
                            size="small"
                            type="number"
                            value={displayValue === '' ? '' : displayValue}
                            disabled={disabled}
                            placeholder="پیش‌فرض سیاست"
                            onChange={(e) => {
                              const v = e.target.value;
                              if (v === '') {
                                updateRow(index, { attachmentMaxBytes: undefined });
                                return;
                              }
                              const n = Number(v);
                              if (!Number.isFinite(n) || n < 0) return;
                              const bytes =
                                unit === 'MB'
                                  ? Math.min(Number.MAX_SAFE_INTEGER, Math.round(n * 1024 * 1024))
                                  : Math.min(Number.MAX_SAFE_INTEGER, Math.round(n * 1024));
                              updateRow(index, { attachmentMaxBytes: bytes });
                            }}
                            inputProps={{
                              dir: 'ltr',
                              min: 0,
                              step: unit === 'MB' ? 0.25 : 64,
                            }}
                          />
                          {row.attachmentMaxBytes != null && row.attachmentMaxBytes > 0 ? (
                            <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.35, px: 0.25 }}>
                              معادل: {humanSizeFromBytes(row.attachmentMaxBytes)}
                            </Typography>
                          ) : null}
                        </Stack>
                      );
                    })()}
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', pt: 1 }}>
                    <TextField
                      size="small"
                      type="number"
                      value={row.attachmentMaxFiles ?? ''}
                      disabled={disabled}
                      placeholder="∞"
                      onChange={(e) => {
                        const v = e.target.value;
                        updateRow(index, {
                          attachmentMaxFiles: v === '' ? undefined : Math.max(0, Math.floor(Number(v) || 0)),
                        });
                      }}
                      sx={{ width: 72 }}
                      inputProps={{ dir: 'ltr', min: 0 }}
                    />
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', pt: 1 }}>
                    <Autocomplete
                      multiple
                      freeSolo
                      size="small"
                      disabled={disabled}
                      options={ATTACHMENT_ACCEPT_SUGGESTIONS}
                      value={parseAcceptTokens(row.attachmentAccept)}
                      onChange={(_, newValue) => {
                        const seen = new Set<string>();
                        const cleaned: string[] = [];
                        for (const x of newValue) {
                          const s = String(x).trim();
                          if (!s || seen.has(s)) continue;
                          seen.add(s);
                          cleaned.push(s);
                        }
                        updateRow(index, {
                          attachmentAccept: cleaned.length ? cleaned.join(',') : undefined,
                        });
                      }}
                      filterSelectedOptions
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          placeholder="از لیست انتخاب یا تایپ و Enter"
                          helperText="هر قلم جدا؛ در JSON با ویرگول ذخیره می‌شود"
                          FormHelperTextProps={{ sx: { mt: 0.5, mx: 0 } }}
                          inputProps={{
                            ...params.inputProps,
                            dir: 'ltr',
                            spellCheck: false,
                            style: { ...params.inputProps.style, fontSize: 12 },
                          }}
                        />
                      )}
                      sx={{ minWidth: 260, maxWidth: 320 }}
                    />
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', textAlign: 'center', pt: 0.5 }}>
                    <FormControlLabel
                      control={
                        <Switch
                          size="small"
                          checked={row.documentRequired}
                          disabled={disabled}
                          onChange={(e) => updateRow(index, { documentRequired: e.target.checked })}
                        />
                      }
                      label=""
                      sx={{ m: 0 }}
                    />
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', textAlign: 'center', pt: 0.5 }}>
                    <Tooltip title="فقط استعلام؛ در ویزارد خوداظهاری نشان داده نمی‌شود">
                      <FormControlLabel
                        control={
                          <Switch
                            size="small"
                            checked={row.inquiryLocked}
                            disabled={disabled}
                            onChange={(e) => updateRow(index, { inquiryLocked: e.target.checked })}
                          />
                        }
                        label=""
                        sx={{ m: 0 }}
                      />
                    </Tooltip>
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', textAlign: 'center', pt: 0.25 }}>
                    <IconButton
                      size="small"
                      disabled={disabled || index === 0}
                      onClick={() => moveRow(index, -1)}
                      aria-label="بالا"
                    >
                      <KeyboardArrowUpIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      disabled={disabled || index >= criteria.length - 1}
                      onClick={() => moveRow(index, 1)}
                      aria-label="پایین"
                    >
                      <KeyboardArrowDownIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      color="error"
                      disabled={disabled}
                      onClick={() => removeRow(index)}
                      aria-label="حذف سطر"
                    >
                      <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Typography variant="caption" color="text.secondary" display="block" sx={{ lineHeight: 1.65 }}>
        <strong>سقف مقدار ورودی</strong> یعنی حداکثر عددی که کاربر برای آن ردیف در ویزارد می‌تواند وارد کند (مثلاً تعداد
        مدرک). <strong>سقف امتیاز ردیف</strong> یعنی حداکثر امتیازی که از همان ردیف بعد از ضرب «امتیاز به‌ازای واحد» در
        مقدار، به دست می‌آید (مستقل از سقف گروهی). برای پیوست: اگر حجم یا فرمت یا تعداد خالی باشد، ویزارد از{' '}
        <strong>documentPolicy</strong> و پیش‌فرض فرمت استفاده می‌کند؛ حجم در JSON همچنان به‌صورت بایت ذخیره می‌شود ولی
        اینجا بر حسب مگابایت/کیلوبایت وارد می‌کنید. <strong>capGroups</strong> را در تب JSON تنظیم کنید.
      </Typography>
    </Stack>
  );
}

/** @deprecated از `FormScoringCriteriaEditor` استفاده کنید */
export type ShahedScoringCriteriaEditorProps = FormScoringCriteriaEditorProps;
/** @deprecated از `FormScoringCriteriaEditor` استفاده کنید */
export const ShahedScoringCriteriaEditor = FormScoringCriteriaEditor;

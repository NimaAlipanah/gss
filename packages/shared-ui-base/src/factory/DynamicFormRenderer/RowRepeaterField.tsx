import { useCallback, useMemo } from 'react';
import type { RowRepeaterConfig, RepeaterRowValue, RowRepeaterSelectOption } from '../../helpers/rowRepeater/types';
import {
  formatFaDigits,
  resolveGradeOptions,
  resolveShiftOptions,
} from '../../helpers/rowRepeater/resolveRowRepeaterOptions';

export type RowRepeaterFieldProps = {
  value: unknown;
  onChange: (rows: RepeaterRowValue[]) => void;
  disabled?: boolean;
  error?: string | null;
  rowRepeater?: RowRepeaterConfig;
  hostContext?: Record<string, unknown>;
  requiredIndicator?: boolean;
};

type RowRepeaterFieldDeps = {
  Box: React.ComponentType<any>;
  Typography: React.ComponentType<any>;
  TextField: React.ComponentType<any>;
  FormControl: React.ComponentType<any>;
  InputLabel: React.ComponentType<any>;
  Select: React.ComponentType<any>;
  MenuItem: React.ComponentType<any>;
  FormHelperText: React.ComponentType<any>;
  IconButton: React.ComponentType<any>;
  Chip: React.ComponentType<any>;
  Button: React.ComponentType<any>;
  AddIcon: React.ComponentType<any>;
  RemoveIcon: React.ComponentType<any>;
};

function emptyRow(config?: RowRepeaterConfig): RepeaterRowValue {
  if (config?.defaultRow && typeof config.defaultRow === 'object') {
    return { ...(config.defaultRow as RepeaterRowValue) };
  }
  return {};
}

function asRows(value: unknown): RepeaterRowValue[] {
  if (!Array.isArray(value)) return [];
  return value.map((r) =>
    r != null && typeof r === 'object' ? { ...(r as RepeaterRowValue) } : {},
  );
}

export function RowRepeaterFieldFactory(deps: RowRepeaterFieldDeps) {
  const {
    Box,
    Typography,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    FormHelperText,
    IconButton,
    Chip,
    Button,
    AddIcon,
    RemoveIcon,
  } = deps;

  return function RowRepeaterField({
    value,
    onChange,
    disabled = false,
    error,
    rowRepeater,
    hostContext,
    requiredIndicator = true,
  }: RowRepeaterFieldProps) {
    const ui = rowRepeater ?? {};
    const labels = ui.labels ?? {};
    const placeholders = ui.placeholders ?? {};
    const rowC = ui.rowChrome ?? {};
    const alertCopy = ui.alerts ?? {};
    const spUi = ui.studentsPerClassUi;
    const warnAbove = Number.isFinite(Number(spUi?.warnAbove)) ? Number(spUi!.warnAbove) : null;
    const errorAbove = Number.isFinite(Number(spUi?.errorAbove)) ? Number(spUi!.errorAbove) : null;
    const spLabels = spUi?.labels ?? {};
    const valCfg = ui.validation ?? {};
    const branchMin = Number.isFinite(Number(valCfg.branchMajorMinGrade))
      ? Number(valCfg.branchMajorMinGrade)
      : null;
    const branchMax = Number.isFinite(Number(valCfg.branchMajorMaxGrade))
      ? Number(valCfg.branchMajorMaxGrade)
      : null;

    const rows = useMemo(() => asRows(value), [value]);
    const gradeOptions = useMemo(
      () => resolveGradeOptions(ui, hostContext),
      [ui, hostContext],
    );
    const shiftOptions = useMemo(() => resolveShiftOptions(ui), [ui]);
    const branchOptions = useMemo(
      () => (Array.isArray(ui.branchOptions) ? ui.branchOptions : []),
      [ui.branchOptions],
    );
    const majorsByBranch = ui.majorsByBranch ?? {};

    const updateRow = useCallback(
      (index: number, patch: Partial<RepeaterRowValue>) => {
        const next = rows.map((row, i) => {
          if (i !== index) return row;
          const merged = { ...row, ...patch };
          if ('branch' in patch && patch.branch !== row.branch) {
            merged.major = '';
          }
          return merged;
        });
        onChange(next);
      },
      [rows, onChange],
    );

    const addRow = useCallback(() => {
      onChange([...rows, emptyRow(ui)]);
    }, [rows, onChange, ui]);

    const removeRow = useCallback(
      (index: number) => {
        onChange(rows.filter((_, i) => i !== index));
      },
      [rows, onChange],
    );

    const addLabel = ui.addRowLabel ?? '';
    const emptyTitle = ui.emptyStateTitle ?? '';
    const emptyDesc = ui.emptyStateDescription ?? '';
    const rowPrefix = rowC.rowPrefix ?? alertCopy.rowLabelPrefix ?? '';
    const chrome = ui.gradesListChrome ?? {};
    const header = ui.header ?? {};
    const sectionTitle = ui.sectionTitle ?? '';
    const stepBadge = chrome.stepBadge ?? '';
    const requiredHint = ui.requiredHint ?? '';
    const showListChrome = Boolean(sectionTitle || stepBadge || chrome.rowCountLabel);

    const listBody =
      rows.length === 0 ? (
          <Box
            sx={{
              border: '1px dashed',
              borderColor: 'divider',
              borderRadius: 2,
              bgcolor: 'action.hover',
              py: 5,
              px: 2,
              textAlign: 'center',
            }}
          >
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>
              {emptyTitle}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {emptyDesc}
            </Typography>
            {!disabled ? (
              <Button variant="contained" size="small" onClick={addRow} startIcon={<AddIcon />}>
                {addLabel}
              </Button>
            ) : null}
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {rows.map((row, index) => {
              const gradeLevel = parseInt(String(row.gradeLevel ?? ''), 10);
              const showBranchMajor =
                branchMin != null &&
                branchMax != null &&
                !Number.isNaN(gradeLevel) &&
                gradeLevel >= branchMin &&
                gradeLevel <= branchMax;
              const branchKey = row.branch != null ? String(row.branch) : '';
              const majors = branchKey ? majorsByBranch[branchKey] ?? [] : [];
              const cap = parseInt(String(row.requestedCapacity || 0), 10);
              const cls = parseInt(String(row.numberOfClasses || 0), 10);
              const studentsPerClass =
                cap > 0 && cls > 0 ? Math.ceil(cap / cls) : 0;
              const gradeLabel =
                gradeOptions.find((o) => String(o.value) === String(row.gradeLevel))?.label ??
                String(row.gradeLevel ?? '');
              const shiftLabel =
                shiftOptions.find((o) => o.value === row.shift)?.label ?? String(row.shift ?? '');

              return (
                <Box
                  key={`grade-row-${index}`}
                  sx={{
                    border: 1,
                    borderColor: row.hasIssue ? 'error.light' : 'divider',
                    bgcolor: row.hasIssue ? 'error.50' : 'background.paper',
                    borderRadius: 2,
                    p: 2,
                  }}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 1,
                      mb: 2,
                    }}
                  >
                    <Box>
                      <Typography variant="subtitle2" fontWeight={700}>
                        {gradeLabel} — {shiftLabel}
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 0.5 }}>
                        <Chip size="small" label={`${rowPrefix} ${formatFaDigits(index + 1)}`} />
                        {row.hasIssue ? (
                          <Chip
                            size="small"
                            color="error"
                            label={alertCopy.needRevisionBadge ?? ''}
                          />
                        ) : null}
                      </Box>
                    </Box>
                    {!disabled ? (
                      <IconButton
                        size="small"
                        aria-label={rowC.deleteAriaLabel ?? ''}
                        onClick={() => removeRow(index)}
                      >
                        <RemoveIcon fontSize="small" />
                      </IconButton>
                    ) : null}
                  </Box>

                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: '1fr',
                        sm: 'repeat(2, 1fr)',
                        md: 'repeat(4, 1fr)',
                      },
                      gap: 2,
                    }}
                  >
                    <FormControl size="small" fullWidth disabled={disabled}>
                      <InputLabel>
                        {labels.gradeLevel ?? ''}
                        {requiredIndicator ? ' *' : ''}
                      </InputLabel>
                      <Select
                        label={labels.gradeLevel ?? ''}
                        value={String(row.gradeLevel ?? '')}
                        onChange={(e: { target: { value: string } }) =>
                          updateRow(index, { gradeLevel: e.target.value })
                        }
                      >
                        <MenuItem value="">
                          <em>{placeholders.gradeLevel ?? ''}</em>
                        </MenuItem>
                        {gradeOptions.map((o) => (
                          <MenuItem key={o.value} value={o.value}>
                            {o.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl size="small" fullWidth disabled={disabled}>
                      <InputLabel>
                        {labels.shift ?? ''}
                        {requiredIndicator ? ' *' : ''}
                      </InputLabel>
                      <Select
                        label={labels.shift ?? ''}
                        value={String(row.shift ?? '')}
                        onChange={(e: { target: { value: string } }) =>
                          updateRow(index, { shift: e.target.value })
                        }
                      >
                        {shiftOptions.map((o) => (
                          <MenuItem key={o.value} value={o.value}>
                            {o.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    {showBranchMajor && branchOptions.length > 0 ? (
                      <FormControl size="small" fullWidth disabled={disabled}>
                        <InputLabel>{labels.branch ?? ''} *</InputLabel>
                        <Select
                          label={labels.branch ?? ''}
                          value={row.branch ?? ''}
                          onChange={(e: { target: { value: string } }) =>
                            updateRow(index, { branch: e.target.value })
                          }
                        >
                          <MenuItem value="">
                            <em>{placeholders.branch ?? ''}</em>
                          </MenuItem>
                          {branchOptions.map((o) => (
                            <MenuItem key={o.value} value={o.value}>
                              {o.label}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    ) : null}

                    {showBranchMajor && row.branch && majors.length > 0 ? (
                      <FormControl size="small" fullWidth disabled={disabled}>
                        <InputLabel>{labels.major ?? ''} *</InputLabel>
                        <Select
                          label={labels.major ?? ''}
                          value={row.major ?? ''}
                          onChange={(e: { target: { value: string } }) =>
                            updateRow(index, { major: e.target.value })
                          }
                        >
                          <MenuItem value="">
                            <em>{placeholders.major ?? ''}</em>
                          </MenuItem>
                          {majors.map((o: RowRepeaterSelectOption) => (
                            <MenuItem key={o.value} value={o.value}>
                              {o.label}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    ) : null}

                    <TextField
                      size="small"
                      type="number"
                      label={labels.requestedCapacity ?? ''}
                      required={requiredIndicator}
                      disabled={disabled}
                      value={row.requestedCapacity ?? ''}
                      placeholder={placeholders.requestedCapacity ?? ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateRow(index, { requestedCapacity: e.target.value })
                      }
                      helperText={ui.hints?.requestedCapacity}
                    />

                    <TextField
                      size="small"
                      type="number"
                      label={labels.numberOfClasses ?? ''}
                      required={requiredIndicator}
                      disabled={disabled}
                      value={row.numberOfClasses ?? ''}
                      placeholder={placeholders.numberOfClasses ?? ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        updateRow(index, { numberOfClasses: e.target.value })
                      }
                    />

                    <Box>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {labels.studentsPerClass ?? ''}
                      </Typography>
                      <Chip
                        size="small"
                        sx={{ mt: 0.5 }}
                        color={
                          studentsPerClass === 0 || warnAbove == null || errorAbove == null
                            ? 'default'
                            : studentsPerClass > errorAbove
                              ? 'error'
                              : studentsPerClass > warnAbove
                                ? 'warning'
                                : 'success'
                        }
                        label={
                          studentsPerClass === 0
                            ? spLabels.pending ?? ''
                            : `${formatFaDigits(studentsPerClass)}${
                                warnAbove != null && errorAbove != null
                                  ? ` — ${
                                      studentsPerClass > errorAbove
                                        ? spLabels.high ?? ''
                                        : studentsPerClass > warnAbove
                                          ? spLabels.medium ?? ''
                                          : spLabels.ok ?? ''
                                    }`
                                  : ''
                              }`
                        }
                      />
                    </Box>
                  </Box>
                </Box>
              );
            })}
          </Box>
        );

    if (!showListChrome) {
      return (
        <Box sx={{ gridColumn: '1 / -1', width: '100%' }}>
          {listBody}
          {error ? <FormHelperText error sx={{ mt: 1 }}>{error}</FormHelperText> : null}
        </Box>
      );
    }

    return (
      <Box sx={{ gridColumn: '1 / -1', width: '100%' }}>
        <Box
          sx={{
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: '16px',
            overflow: 'hidden',
            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
          }}
        >
          <Box
            sx={{
              px: 2,
              py: 2,
              borderBottom: '1px solid',
              borderColor: 'divider',
              bgcolor: 'grey.50',
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 2,
                flexWrap: 'wrap',
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  {stepBadge ? (
                    <Box
                      sx={{
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        bgcolor: 'grey.900',
                        color: 'common.white',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.6875rem',
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      {stepBadge}
                    </Box>
                  ) : null}
                  {sectionTitle ? (
                    <Typography variant="subtitle1" fontWeight={600} color="text.primary">
                      {sectionTitle}
                    </Typography>
                  ) : null}
                </Box>
                {requiredHint ? (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                    {requiredHint}{' '}
                    {requiredIndicator ? (
                      <>
                        {chrome.requiredFieldsLead ?? ''}{' '}
                        <Box component="span" sx={{ color: 'error.main', fontWeight: 600 }}>
                          *
                        </Box>{' '}
                        {chrome.requiredFieldsTail ?? ''}
                      </>
                    ) : null}
                  </Typography>
                ) : null}
                <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                  {chrome.rowCountLabel ? (
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`${chrome.rowCountLabel} ${formatFaDigits(rows.length)}`}
                    />
                  ) : null}
                  {!disabled && header.editModeBadge ? (
                    <Chip
                      size="small"
                      variant="outlined"
                      label={header.editModeBadge}
                      sx={{
                        borderColor: 'success.light',
                        bgcolor: 'success.50',
                        color: 'success.dark',
                      }}
                    />
                  ) : null}
                </Box>
              </Box>
              {!disabled ? (
                <Button variant="outlined" size="small" onClick={addRow} startIcon={<AddIcon />}>
                  {addLabel}
                </Button>
              ) : null}
            </Box>
          </Box>
          <Box sx={{ p: 2 }}>{listBody}</Box>
        </Box>
        {error ? <FormHelperText error sx={{ mt: 1 }}>{error}</FormHelperText> : null}
      </Box>
    );
  };
}

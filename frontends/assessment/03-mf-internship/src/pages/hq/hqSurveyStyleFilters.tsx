import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Autocomplete,
  Box,
  Button,
  FormControl,
  IconButton,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import FilterAltOffOutlinedIcon from '@mui/icons-material/FilterAltOffOutlined';
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import { ACTION_BTN_SX } from './hqInternshipOverviewUi';

export type SurveyFilterOption = { value: string; label: string };

export type SurveyFilterField = {
  key: string;
  label: string;
  value: string;
  display: string;
  options: SurveyFilterOption[];
  disabled?: boolean;
  emptyLabel?: string;
  /** لیست قابل‌مرور + جستجوی اختیاری (برای لیست‌های بلند مثل مدرسه) */
  searchable?: boolean;
  onChange: (value: string) => void;
  onClear: () => void;
};

const selectSx = (disabled?: boolean) => ({
  height: 36,
  fontSize: '0.875rem',
  bgcolor: disabled ? '#F8FAFC' : '#fff',
  color: disabled ? '#94A3B8' : '#334155',
  '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E2E8F0' },
  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#CBD5E1' },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#93C5FD' },
});

function SearchableFilterField({ field }: { field: SurveyFilterField }) {
  const selected = field.options.find((o) => o.value === field.value) ?? null;
  return (
    <Autocomplete
      size="small"
      disabled={field.disabled}
      options={field.options}
      value={selected}
      onChange={(_e, opt) => field.onChange(opt?.value ?? '')}
      getOptionLabel={(o) => o.label}
      isOptionEqualToValue={(a, b) => a.value === b.value}
      clearOnEscape
      openOnFocus
      autoHighlight
      disablePortal
      noOptionsText={field.disabled ? field.emptyLabel || 'غیرفعال' : 'موردی یافت نشد'}
      ListboxProps={{ style: { maxHeight: 280 } }}
      renderInput={(params) => (
        <TextField
          {...params}
          size="small"
          placeholder={field.emptyLabel || 'همه — جستجو یا از لیست انتخاب کنید'}
          sx={{
            '& .MuiOutlinedInput-root': {
              height: 36,
              fontSize: '0.875rem',
              bgcolor: field.disabled ? '#F8FAFC' : '#fff',
              '& fieldset': { borderColor: '#E2E8F0' },
              '&:hover fieldset': { borderColor: '#CBD5E1' },
              '&.Mui-focused fieldset': { borderColor: '#93C5FD' },
            },
            '& .MuiInputBase-input': {
              py: 0,
              color: field.disabled ? '#94A3B8' : '#334155',
            },
          }}
        />
      )}
      sx={{
        width: '100%',
        '& .MuiAutocomplete-clearIndicator': { visibility: field.value ? 'visible' : 'hidden' },
      }}
    />
  );
}

function SelectFilterField({ field }: { field: SurveyFilterField }) {
  return (
    <FormControl fullWidth size="small">
      <Select
        value={field.value}
        displayEmpty
        disabled={field.disabled}
        onChange={(e) => field.onChange(String(e.target.value))}
        MenuProps={{ disablePortal: true, PaperProps: { sx: { maxHeight: 280 } } }}
        sx={selectSx(field.disabled)}
      >
        <MenuItem value="">{field.emptyLabel || 'همه'}</MenuItem>
        {field.options.map((option) => (
          <MenuItem key={option.value} value={option.value}>
            {option.label}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

/** دکمهٔ فیلتر + پنل انتخاب + تگ‌های فیلتر فعال — هم‌الگوی گزارش جامع / نتایج نظرسنجی. */
export function SurveyStyleFilters({
  start,
  endAction,
  extra,
  fields,
  onClearAll,
}: {
  start?: ReactNode;
  endAction?: ReactNode;
  extra?: ReactNode;
  fields: SurveyFilterField[];
  onClearAll: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const active = fields.filter((field) => Boolean(field.value) && !field.disabled);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target && rootRef.current && !rootRef.current.contains(target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <Stack gap={1} sx={{ minWidth: 0 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1.5}>
        <Box sx={{ minWidth: 0 }}>{start}</Box>
        <Stack direction="row" gap={1} alignItems="flex-start" sx={{ direction: 'ltr', flexShrink: 0 }}>
          <Box ref={rootRef} dir="rtl" sx={{ position: 'relative' }}>
            <Button
              type="button"
              size="small"
              onClick={() => setOpen((v) => !v)}
              startIcon={<FilterAltOutlinedIcon sx={{ fontSize: 18 }} />}
              aria-expanded={open}
              sx={{
                ...ACTION_BTN_SX,
                height: 36,
                px: 1.5,
                borderRadius: '8px',
                fontWeight: 700,
                fontSize: '0.875rem',
                border: '1px solid',
                ...(open || active.length
                  ? {
                      borderColor: '#1D4ED8',
                      bgcolor: '#2563EB',
                      color: '#fff',
                      boxShadow: '0 1px 2px rgba(37, 99, 235, 0.25)',
                      '&:hover': { bgcolor: '#1D4ED8', borderColor: '#1E40AF' },
                    }
                  : {
                      borderColor: '#BFDBFE',
                      bgcolor: '#EFF6FF',
                      color: '#1E40AF',
                      '&:hover': { bgcolor: '#DBEAFE', borderColor: '#93C5FD' },
                    }),
              }}
            >
              فیلترها
              {active.length ? (
                <Box
                  component="span"
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minWidth: 20,
                    height: 20,
                    px: 0.6,
                    borderRadius: '999px',
                    bgcolor: 'rgba(255,255,255,0.25)',
                    fontSize: '0.6875rem',
                    fontWeight: 800,
                    lineHeight: 1,
                  }}
                >
                  {active.length.toLocaleString('fa-IR')}
                </Box>
              ) : null}
            </Button>
            {open ? (
              <Box
                sx={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  left: 0,
                  zIndex: 30,
                  width: 360,
                  maxHeight: '75vh',
                  overflowY: 'auto',
                  overflowX: 'hidden',
                  p: 1.5,
                  borderRadius: '12px',
                  border: '1px solid #E2E8F0',
                  bgcolor: '#fff',
                  boxShadow: '0 12px 28px rgba(15, 23, 42, 0.12)',
                }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.25 }}>
                  <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, color: '#0F172A' }}>فیلترها</Typography>
                  <IconButton size="small" onClick={() => setOpen(false)} aria-label="بستن فیلترها">
                    <CloseIcon sx={{ fontSize: 16, color: '#94A3B8' }} />
                  </IconButton>
                </Stack>
                <Stack gap={1.25}>
                  {fields.map((field) => (
                    <Box key={field.key}>
                      <Typography sx={{ fontSize: '0.6875rem', fontWeight: 700, color: '#475569', mb: 0.5 }}>
                        {field.label}
                        {field.searchable ? (
                          <Box component="span" sx={{ fontWeight: 500, color: '#94A3B8', mr: 0.5 }}>
                            {' '}
                            — از لیست انتخاب یا جستجو
                          </Box>
                        ) : null}
                      </Typography>
                      {field.searchable ? <SearchableFilterField field={field} /> : <SelectFilterField field={field} />}
                    </Box>
                  ))}
                </Stack>
                {active.length ? (
                  <Button
                    type="button"
                    fullWidth
                    size="small"
                    startIcon={<FilterAltOffOutlinedIcon sx={{ fontSize: 16 }} />}
                    onClick={onClearAll}
                    sx={{
                      ...ACTION_BTN_SX,
                      mt: 1.5,
                      height: 36,
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      bgcolor: '#F8FAFC',
                      color: '#334155',
                      fontWeight: 700,
                      fontSize: '0.75rem',
                      '&:hover': { bgcolor: '#F1F5F9' },
                    }}
                  >
                    پاک کردن فیلترها
                  </Button>
                ) : null}
              </Box>
            ) : null}
          </Box>
          {endAction}
        </Stack>
      </Stack>
      {extra}
      {active.length ? (
        <Stack direction="row" gap={0.75} flexWrap="wrap" alignItems="center">
          {active.map((field) => (
            <Box
              key={field.key}
              component="button"
              type="button"
              onClick={field.onClear}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.5,
                border: 'none',
                cursor: 'pointer',
                borderRadius: '6px',
                bgcolor: '#F1F5F9',
                px: 1,
                py: 0.25,
                fontSize: '0.6875rem',
                fontWeight: 500,
                color: '#334155',
                lineHeight: 1.6,
              }}
            >
              {field.label}: {field.display || field.value}
              <CloseIcon sx={{ fontSize: 14, color: '#64748B' }} />
            </Box>
          ))}
        </Stack>
      ) : null}
    </Stack>
  );
}

import { useCallback, useMemo, useState } from 'react';
import MuiTextField from '@mui/material/TextField';
import Box from '@mui/material/Box';
import Popover from '@mui/material/Popover';
import FormControl from '@mui/material/FormControl';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Typography from '@mui/material/Typography';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import type { TextFieldProps as MuiTextFieldProps } from '@mui/material/TextField';
import {
  gregorianToJalali,
  jalaliToGregorian,
  parseIsoDate,
  toIsoDate,
  jalaliMonthLength,
  JALALI_MONTH_NAMES,
} from './utils/dateCalendar';

export type CalendarType = 'shamsi' | 'miladi';

export interface DateFieldProps extends Omit<MuiTextFieldProps, 'variant' | 'value' | 'onChange' | 'type' | 'error'> {
  /** مقدار به صورت رشتهٔ ISO (YYYY-MM-DD) یا خالی */
  value: string;
  /** فراخوانی با مقدار ISO یا '' */
  onChange: (value: string) => void;
  /** تقویم: شمسی یا میلادی */
  calendar?: CalendarType;
  label?: string;
  /** متن خطا (نمایش به‌صورت helper قرمز) */
  error?: string;
  helperText?: string;
  fullWidth?: boolean;
  required?: boolean;
  disabled?: boolean;
  /** محدودهٔ سال شمسی برای حالت shamsi (پیش‌فرض ۱۳۰۰–۱۴۵۰) */
  shamsiYearMin?: number;
  shamsiYearMax?: number;
}

const DEFAULT_SHAMSI_YEAR_MIN = 1300;
const DEFAULT_SHAMSI_YEAR_MAX = 1450;

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

function toPersianDigits(s: string): string {
  return s.replace(/\d/g, (d) => PERSIAN_DIGITS[parseInt(d, 10)] ?? d);
}

/** شنبه = ستون اول (راست‌به‌چپ) */
const WEEKDAY_LABELS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

/** ماه/سال داخل نوار ltr؛ خود Select راست‌چین برای متن فارسی */
const SHAMSI_SELECT_SX = {
  width: '100%',
  minWidth: 0,
  direction: 'rtl' as const,
  '& .MuiSelect-select': {
    textAlign: 'right',
    display: 'flex',
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
};

const SHAMSI_SELECT_MENU_PROPS = {
  PaperProps: {
    sx: { direction: 'rtl' as const },
  },
  anchorOrigin: { vertical: 'bottom' as const, horizontal: 'right' as const },
  transformOrigin: { vertical: 'top' as const, horizontal: 'right' as const },
};

/** فاصلهٔ روز اول ماه از شنبه (۰ = شنبه، …، ۶ = جمعه) */
function jalaliFirstDayOffsetFromSaturday(jy: number, jm: number): number {
  const g = jalaliToGregorian(jy, jm, 1);
  const d = new Date(g.year, g.month - 1, g.day);
  const jsDay = d.getDay();
  return (jsDay + 1) % 7;
}

function addJalaliMonths(jy: number, jm: number, delta: number): { year: number; month: number } {
  let y = jy;
  let m = jm + delta;
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  while (m < 1) {
    m += 12;
    y -= 1;
  }
  return { year: y, month: m };
}

function todayGregorianParts(): { year: number; month: number; day: number } {
  const n = new Date();
  return { year: n.getFullYear(), month: n.getMonth() + 1, day: n.getDate() };
}

export function DateField({
  value,
  onChange,
  calendar = 'shamsi',
  label,
  error,
  helperText,
  fullWidth,
  required,
  disabled,
  shamsiYearMin = DEFAULT_SHAMSI_YEAR_MIN,
  shamsiYearMax = DEFAULT_SHAMSI_YEAR_MAX,
  margin,
  size = 'small',
  sx,
  inputProps: userInputProps,
  InputProps: userInputPropsMui,
  InputLabelProps: userInputLabelProps,
  ...rest
}: DateFieldProps) {
  const isoParsed = useMemo(() => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseIsoDate(value) : null), [value]);

  const selectedJalali = useMemo(() => {
    if (!isoParsed) return null;
    return gregorianToJalali(isoParsed.year, isoParsed.month, isoParsed.day);
  }, [isoParsed]);

  const displayShamsiText = useMemo(() => {
    if (!selectedJalali) return '';
    const { year, month, day } = selectedJalali;
    const raw = `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
    return toPersianDigits(raw);
  }, [selectedJalali]);

  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);

  const todayJ = useMemo(() => {
    const t = todayGregorianParts();
    return gregorianToJalali(t.year, t.month, t.day);
  }, []);

  const [viewYear, setViewYear] = useState(todayJ.year);
  const [viewMonth, setViewMonth] = useState(todayJ.month);

  const syncViewFromValue = useCallback(() => {
    if (selectedJalali) {
      setViewYear(selectedJalali.year);
      setViewMonth(selectedJalali.month);
    } else {
      setViewYear(todayJ.year);
      setViewMonth(todayJ.month);
    }
  }, [selectedJalali, todayJ.year, todayJ.month]);

  const handleOpen = (el: HTMLElement) => {
    if (disabled) return;
    syncViewFromValue();
    setAnchorEl(el);
  };

  const handleClose = () => setAnchorEl(null);

  const goPrevMonth = () => {
    const next = addJalaliMonths(viewYear, viewMonth, -1);
    if (next.year < shamsiYearMin) return;
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  const goNextMonth = () => {
    const next = addJalaliMonths(viewYear, viewMonth, 1);
    if (next.year > shamsiYearMax) return;
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  const canPrev =
    viewYear > shamsiYearMin || (viewYear === shamsiYearMin && viewMonth > 1);
  const canNext =
    viewYear < shamsiYearMax || (viewYear === shamsiYearMax && viewMonth < 12);

  const shamsiYearOptions = useMemo(() => {
    const list: number[] = [];
    for (let y = shamsiYearMax; y >= shamsiYearMin; y--) list.push(y);
    return list;
  }, [shamsiYearMin, shamsiYearMax]);

  const gridCells = useMemo(() => {
    const len = jalaliMonthLength(viewYear, viewMonth);
    const offset = jalaliFirstDayOffsetFromSaturday(viewYear, viewMonth);
    const cells: ({ kind: 'blank' } | { kind: 'day'; day: number })[] = [];
    for (let i = 0; i < offset; i++) cells.push({ kind: 'blank' });
    for (let d = 1; d <= len; d++) cells.push({ kind: 'day', day: d });
    while (cells.length % 7 !== 0) cells.push({ kind: 'blank' });
    while (cells.length < 42) cells.push({ kind: 'blank' });
    return cells;
  }, [viewYear, viewMonth]);

  const pickDay = (day: number) => {
    const g = jalaliToGregorian(viewYear, viewMonth, day);
    onChange(toIsoDate(g));
    handleClose();
  };

  if (calendar === 'miladi') {
    return (
      <MuiTextField
        type="date"
        label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={!!error}
        helperText={error || helperText}
        fullWidth={fullWidth}
        required={required}
        disabled={disabled}
        variant="outlined"
        size={size}
        margin={margin}
        inputProps={{ dir: 'ltr', ...userInputProps }}
        InputProps={userInputPropsMui}
        InputLabelProps={{ shrink: true, ...userInputLabelProps }}
        sx={sx}
        {...rest}
      />
    );
  }

  return (
    <>
      <MuiTextField
        label={label}
        variant="outlined"
        size={size}
        margin={margin}
        sx={sx}
        value={displayShamsiText}
        placeholder={toPersianDigits('1403/01/01')}
        onClick={(e) => handleOpen(e.currentTarget)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpen(e.currentTarget);
          }
        }}
        error={!!error}
        helperText={error || helperText}
        disabled={disabled}
        fullWidth={fullWidth}
        required={required}
        inputProps={{
          readOnly: true,
          dir: 'rtl',
          'aria-haspopup': 'dialog',
          ...userInputProps,
        }}
        InputProps={{
          sx: { cursor: disabled ? 'default' : 'pointer' },
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                size="small"
                edge="end"
                disabled={disabled}
                aria-label="باز کردن تقویم"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpen(e.currentTarget);
                }}
              >
                <CalendarMonthIcon fontSize="small" />
              </IconButton>
            </InputAdornment>
          ),
          ...userInputPropsMui,
        }}
        InputLabelProps={{
          shrink: Boolean(displayShamsiText) || open,
          ...userInputLabelProps,
        }}
        {...rest}
      />

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: {
              mt: 0.5,
              p: 1.5,
              minWidth: 300,
              maxWidth: 360,
              direction: 'rtl',
            },
          },
        }}
      >
        {/* نوار با direction:ltr تا جهت فلش‌ها با RTL والد قاطی نشود و همیشه یک سطر بماند */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: '36px minmax(0, 1fr) minmax(72px, 96px) 36px',
            alignItems: 'center',
            columnGap: 1,
            mb: 1,
            width: '100%',
            direction: 'ltr',
          }}
        >
          <IconButton
            size="small"
            onClick={goPrevMonth}
            disabled={!canPrev}
            aria-label="ماه قبل"
            sx={{ p: 0.5 }}
          >
            <ChevronLeft fontSize="small" />
          </IconButton>
          <FormControl size="small" variant="outlined" sx={SHAMSI_SELECT_SX}>
            <Select
              value={viewMonth}
              onChange={(e) => setViewMonth(Number(e.target.value))}
              aria-label="ماه"
              MenuProps={SHAMSI_SELECT_MENU_PROPS}
              renderValue={(v) => JALALI_MONTH_NAMES[Number(v) - 1]}
            >
              {JALALI_MONTH_NAMES.map((name, i) => (
                <MenuItem key={name} value={i + 1} sx={{ justifyContent: 'flex-end' }}>
                  {name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" variant="outlined" sx={SHAMSI_SELECT_SX}>
            <Select
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value))}
              aria-label="سال"
              MenuProps={SHAMSI_SELECT_MENU_PROPS}
              renderValue={(v) => toPersianDigits(String(v))}
            >
              {shamsiYearOptions.map((y) => (
                <MenuItem key={y} value={y} sx={{ justifyContent: 'flex-end' }}>
                  {toPersianDigits(String(y))}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <IconButton
            size="small"
            onClick={goNextMonth}
            disabled={!canNext}
            aria-label="ماه بعد"
            sx={{ p: 0.5 }}
          >
            <ChevronRight fontSize="small" />
          </IconButton>
        </Box>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            gap: 0.25,
            textAlign: 'center',
          }}
        >
          {WEEKDAY_LABELS.map((w) => (
            <Typography key={w} variant="caption" color="text.secondary" sx={{ py: 0.5, fontWeight: 600 }}>
              {w}
            </Typography>
          ))}
          {gridCells.map((cell, idx) => {
            if (cell.kind === 'blank') {
              return <Box key={`b-${idx}`} sx={{ minHeight: 32 }} />;
            }
            const { day } = cell;
            const isSelected =
              selectedJalali != null &&
              selectedJalali.year === viewYear &&
              selectedJalali.month === viewMonth &&
              selectedJalali.day === day;
            const isToday =
              todayJ.year === viewYear && todayJ.month === viewMonth && todayJ.day === day;
            return (
              <Box
                key={`d-${day}`}
                component="button"
                type="button"
                onClick={() => pickDay(day)}
                sx={{
                  minHeight: 32,
                  minWidth: 32,
                  p: 0,
                  m: 0,
                  border: 'none',
                  borderRadius: 1,
                  cursor: 'pointer',
                  bgcolor: isSelected ? 'primary.main' : 'transparent',
                  color: isSelected ? 'primary.contrastText' : 'text.primary',
                  fontSize: '0.8125rem',
                  fontFamily: 'inherit',
                  lineHeight: 1,
                  ...(isToday && !isSelected
                    ? { border: '1px dashed', borderColor: 'primary.main', boxSizing: 'border-box' as const }
                    : {}),
                  '&:hover': {
                    bgcolor: isSelected ? 'primary.dark' : 'action.hover',
                  },
                }}
              >
                {toPersianDigits(String(day))}
              </Box>
            );
          })}
        </Box>
      </Popover>
    </>
  );
}

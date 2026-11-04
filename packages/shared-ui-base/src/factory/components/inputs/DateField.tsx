import { useCallback, useMemo, useState, type ChangeEvent, type KeyboardEvent, type MouseEvent } from 'react';
import type { BaseTextFieldProps, DateFieldProps } from '../../../types';
import {
  gregorianToJalali,
  jalaliToGregorian,
  parseIsoDate,
  toIsoDate,
  jalaliMonthLength,
  JALALI_MONTH_NAMES,
  DEFAULT_SHAMSI_YEAR_MIN,
  DEFAULT_SHAMSI_YEAR_MAX,
  toPersianDigits,
  todayGregorianParts,
  addJalaliMonths,
  jalaliFirstDayOffsetFromSaturday,
  SHAMSI_SELECT_SX,
  SHAMSI_SELECT_MENU_PROPS,
  WEEKDAY_LABELS,
} from '../../../helpers';

type DateFieldFactoryDeps = {
  BaseTextField: React.ComponentType<BaseTextFieldProps>;
  BaseBox: React.ComponentType<any>;
  BasePopover: React.ComponentType<any>;
  BaseFormControl: React.ComponentType<any>;
  BaseMenuItem: React.ComponentType<any>;
  BaseSelect: React.ComponentType<any>;
  BaseIconButton: React.ComponentType<any>;
  BaseInputAdornment: React.ComponentType<any>;
  BaseTypography: React.ComponentType<any>;
  ChevronLeftIcon: React.ComponentType<any>;
  ChevronRightIcon: React.ComponentType<any>;
  CalendarMonthIcon: React.ComponentType<any>;
};

export function DateFieldFactory({
  BaseTextField,
  BaseBox,
  BasePopover,
  BaseFormControl,
  BaseMenuItem,
  BaseSelect,
  BaseIconButton,
  BaseInputAdornment,
  BaseTypography,
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarMonthIcon,
}: DateFieldFactoryDeps) {
  return function DateField({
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
    const isoParsed = useMemo(
      () => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseIsoDate(value) : null),
      [value],
    );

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

    const canPrev = viewYear > shamsiYearMin || (viewYear === shamsiYearMin && viewMonth > 1);
    const canNext = viewYear < shamsiYearMax || (viewYear === shamsiYearMax && viewMonth < 12);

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
        <BaseTextField
          type="date"
          label={label}
          value={value}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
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
        <BaseTextField
        label={label}
        variant="outlined"
        size={size}
        margin={margin}
        sx={sx}
        value={displayShamsiText}
        placeholder={toPersianDigits('1403/01/01')}
        onClick={(e: MouseEvent<HTMLElement>) => handleOpen(e.currentTarget)}
        onKeyDown={(e: KeyboardEvent<HTMLElement>) => {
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
            <BaseInputAdornment position="end">
              <BaseIconButton
                size="small"
                edge="end"
                disabled={disabled}
                aria-label="باز کردن تقویم"
                onClick={(e: MouseEvent<HTMLElement>) => {
                  e.stopPropagation();
                  handleOpen(e.currentTarget);
                }}
              >
                <CalendarMonthIcon fontSize="small" />
              </BaseIconButton>
            </BaseInputAdornment>
          ),
          ...userInputPropsMui,
        }}
        InputLabelProps={{
          shrink: Boolean(displayShamsiText) || open,
          ...userInputLabelProps,
        }}
        {...rest}
      />

        <BasePopover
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
          <BaseBox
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
            <BaseIconButton
            size="small"
            onClick={goPrevMonth}
            disabled={!canPrev}
            aria-label="ماه قبل"
            sx={{ p: 0.5 }}
          >
            <ChevronLeftIcon fontSize="small" />
          </BaseIconButton>
          <BaseFormControl size="small" variant="outlined" sx={SHAMSI_SELECT_SX}>
            <BaseSelect
              value={viewMonth}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setViewMonth(Number(e.target.value))}
              aria-label="ماه"
              MenuProps={SHAMSI_SELECT_MENU_PROPS}
              renderValue={(v: unknown) => JALALI_MONTH_NAMES[Number(v) - 1]}
            >
              {JALALI_MONTH_NAMES.map((name, i) => (
                <BaseMenuItem key={name} value={i + 1} sx={{ justifyContent: 'flex-end' }}>
                  {name}
                </BaseMenuItem>
              ))}
            </BaseSelect>
          </BaseFormControl>
          <BaseFormControl size="small" variant="outlined" sx={SHAMSI_SELECT_SX}>
            <BaseSelect
              value={viewYear}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setViewYear(Number(e.target.value))}
              aria-label="سال"
              MenuProps={SHAMSI_SELECT_MENU_PROPS}
              renderValue={(v: unknown) => toPersianDigits(String(v))}
            >
              {shamsiYearOptions.map((y) => (
                <BaseMenuItem key={y} value={y} sx={{ justifyContent: 'flex-end' }}>
                  {toPersianDigits(String(y))}
                </BaseMenuItem>
              ))}
            </BaseSelect>
          </BaseFormControl>
          <BaseIconButton
            size="small"
            onClick={goNextMonth}
            disabled={!canNext}
            aria-label="ماه بعد"
            sx={{ p: 0.5 }}
          >
            <ChevronRightIcon fontSize="small" />
          </BaseIconButton>
        </BaseBox>
        <BaseBox
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            gap: 0.25,
            textAlign: 'center',
          }}
        >
          {WEEKDAY_LABELS.map((w) => (
            <BaseTypography key={w} variant="caption" color="text.secondary" sx={{ py: 0.5, fontWeight: 600 }}>
              {w}
            </BaseTypography>
          ))}
          {gridCells.map((cell, idx) => {
            if (cell.kind === 'blank') {
              return <BaseBox key={`b-${idx}`} sx={{ minHeight: 32 }} />;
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
              <BaseBox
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
              </BaseBox>
            );
          })}
        </BaseBox>
      </BasePopover>
    </>
    );
  };
}

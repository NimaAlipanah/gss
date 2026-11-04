import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import CloseIcon from '@mui/icons-material/Close';
import {
  Box,
  Button,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Popover,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  formatBirthDateForDisplay,
  gregorianToJalali,
  gregorianYmdFromJalali,
  jalaliMonthLength,
  parseBirthDateFormValue,
  type JalaliParts,
} from '../utils/jalaaliCalendar';
import { TEHRAN_TIME_ZONE } from '../utils/persianDigits';

const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

function toPersianDigits(input: string | number): string {
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(input).replace(/[0-9]/g, (d) => persianDigits[parseInt(d, 10)] ?? d);
}

function todayJalali(): JalaliParts {
  const parts: Record<string, string> = {};
  new Intl.DateTimeFormat('en-CA', {
    timeZone: TEHRAN_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .formatToParts(new Date())
    .forEach((p) => {
      if (p.type !== 'literal') parts[p.type] = p.value;
    });
  return gregorianToJalali(Number(parts.year), Number(parts.month), Number(parts.day));
}

export function JalaliDatePicker({
  label,
  value,
  onChange,
  disabled,
  fullWidth = true,
  placeholder = 'انتخاب تاریخ شمسی',
}: {
  label: string;
  /** میلادی YYYY-MM-DD — همان قالب API گزارش */
  value: string;
  onChange: (gregorianYmd: string) => void;
  disabled?: boolean;
  fullWidth?: boolean;
  placeholder?: string;
}) {
  const theme = useTheme();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);

  const today = useMemo(() => todayJalali(), []);
  const valueJalali = useMemo(() => parseBirthDateFormValue(value) ?? null, [value]);
  const initial = valueJalali ?? today;

  const [jy, setJy] = useState(initial.year);
  const [jm, setJm] = useState(initial.month);
  const [jd, setJd] = useState(initial.day);

  useEffect(() => {
    const j = parseBirthDateFormValue(value) ?? today;
    setJy(j.year);
    setJm(j.month);
    setJd(j.day);
  }, [value, today]);

  const display = formatBirthDateForDisplay(value, toPersianDigits);
  const yearOptions = useMemo(() => {
    const cur = today.year;
    return Array.from({ length: 12 }, (_, i) => cur - i);
  }, [today.year]);

  const daysInMonth = jalaliMonthLength(jy, jm);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const pickDay = (day: number) => {
    onChange(gregorianYmdFromJalali(jy, jm, day));
    setAnchorEl(null);
  };

  const pickToday = () => {
    setJy(today.year);
    setJm(today.month);
    setJd(today.day);
    onChange(gregorianYmdFromJalali(today.year, today.month, today.day));
    setAnchorEl(null);
  };

  const clearValue = (e: MouseEvent) => {
    e.stopPropagation();
    onChange('');
  };

  return (
    <>
      <TextField
        fullWidth={fullWidth}
        size="small"
        label={label}
        value={display}
        placeholder={placeholder}
        disabled={disabled}
        onClick={(e) => {
          if (!disabled) setAnchorEl(e.currentTarget);
        }}
        InputProps={{
          readOnly: true,
          sx: { cursor: disabled ? 'default' : 'pointer' },
          endAdornment: (
            <InputAdornment position="end">
              {display && !disabled ? (
                <IconButton size="small" onClick={clearValue} edge="end" aria-label="پاک کردن تاریخ">
                  <CloseIcon fontSize="small" />
                </IconButton>
              ) : null}
              <CalendarMonthOutlinedIcon fontSize="small" color="action" />
            </InputAdornment>
          ),
        }}
      />
      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { p: 2, width: 300, maxWidth: '95vw' } } }}
      >
        <Stack gap={1.5}>
          <Stack direction="row" gap={1}>
            <FormControl size="small" fullWidth>
              <InputLabel id={`${label}-jy`}>سال</InputLabel>
              <Select
                labelId={`${label}-jy`}
                label="سال"
                value={jy}
                onChange={(e) => {
                  const y = Number(e.target.value);
                  setJy(y);
                  const max = jalaliMonthLength(y, jm);
                  if (jd > max) setJd(max);
                }}
              >
                {yearOptions.map((y) => (
                  <MenuItem key={y} value={y}>
                    {toPersianDigits(y)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel id={`${label}-jm`}>ماه</InputLabel>
              <Select
                labelId={`${label}-jm`}
                label="ماه"
                value={jm}
                onChange={(e) => {
                  const m = Number(e.target.value);
                  setJm(m);
                  const max = jalaliMonthLength(jy, m);
                  if (jd > max) setJd(max);
                }}
              >
                {JALALI_MONTHS.map((name, idx) => (
                  <MenuItem key={name} value={idx + 1}>
                    {name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 0.5,
            }}
          >
            {days.map((day) => {
              const selected = valueJalali?.year === jy && valueJalali?.month === jm && valueJalali?.day === day;
              return (
                <Button
                  key={day}
                  size="small"
                  variant={selected ? 'contained' : 'text'}
                  onClick={() => pickDay(day)}
                  sx={{
                    minWidth: 0,
                    px: 0.5,
                    py: 0.75,
                    fontWeight: selected ? 800 : 600,
                    fontFeatureSettings: '"tnum"',
                    bgcolor: selected ? theme.palette.primary.main : undefined,
                  }}
                >
                  {toPersianDigits(day)}
                </Button>
              );
            })}
          </Box>

          <Button
            size="small"
            variant="outlined"
            onClick={pickToday}
            sx={{ borderColor: alpha(theme.palette.divider, 0.9) }}
          >
            امروز ({toPersianDigits(formatBirthDateForDisplay(gregorianYmdFromJalali(today.year, today.month, today.day), toPersianDigits))})
          </Button>
          {!display ? (
            <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
              روز را انتخاب کنید
            </Typography>
          ) : null}
        </Stack>
      </Popover>
    </>
  );
}

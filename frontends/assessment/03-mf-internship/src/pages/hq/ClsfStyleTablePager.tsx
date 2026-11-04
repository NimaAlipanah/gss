import { Box, ButtonBase, MenuItem, Select, Stack, Typography } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

function faDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);
}

function pageList(current: number, totalPages: number): Array<number | '…'> {
  const total = Math.max(1, totalPages);
  const cur = Math.min(Math.max(1, current), total);
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const mark = new Set<number>();
  const include = (n: number) => {
    if (n >= 1 && n <= total) mark.add(n);
  };
  include(1);
  include(total);
  include(cur);
  include(cur - 1);
  include(cur + 1);
  if (cur <= 3) {
    include(2);
    include(3);
    include(4);
  }
  if (cur >= total - 2) {
    include(total - 1);
    include(total - 2);
    include(total - 3);
  }
  const nums = [...mark].sort((a, b) => a - b);
  const out: Array<number | '…'> = [];
  for (let i = 0; i < nums.length; i += 1) {
    if (i > 0 && nums[i]! - nums[i - 1]! > 1) out.push('…');
    out.push(nums[i]!);
  }
  return out;
}

const cellSx = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: 32,
  height: 32,
  px: 0.5,
  border: 0,
  borderInlineStart: '1px solid #E5E7EB',
  bgcolor: '#fff',
  color: '#4B5563',
  fontSize: '0.72rem',
  fontWeight: 600,
  fontVariantNumeric: 'tabular-nums',
  lineHeight: 1,
  cursor: 'pointer',
  '&:first-of-type': { borderInlineStart: 0 },
  '&:hover:not(:disabled)': { bgcolor: '#F9FAFB', color: '#111827' },
  '&.is-active': { bgcolor: '#F0F2F5', color: '#374151', cursor: 'default' },
  '&:disabled': { opacity: 0.4, cursor: 'not-allowed' },
} as const;

/**
 * پِیجر هم‌سبک لیست جامع هنرجویان / کلاس‌بندی (ClassificationTablePager).
 * `page` صفرپایه است (مثل TablePagination).
 */
export function ClsfStyleTablePager({
  total,
  page,
  pageSize,
  pageSizes = [10, 20, 30, 50, 100],
  onPageChange,
  onPageSizeChange,
}: {
  total: number;
  page: number;
  pageSize: number;
  pageSizes?: number[];
  onPageChange: (pageZeroBased: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
  const safePage1 = Math.min(Math.max(1, page + 1), totalPages);
  const from = total === 0 ? 0 : (safePage1 - 1) * pageSize + 1;
  const to = Math.min(total, safePage1 * pageSize);
  const pages = pageList(safePage1, totalPages);

  return (
    <Box
      dir="rtl"
      sx={{
        display: 'grid',
        gridTemplateColumns: '1fr auto 1fr',
        alignItems: 'center',
        gap: 1.5,
        width: '100%',
        minHeight: 40,
        px: 1.25,
        py: 1.1,
        boxSizing: 'border-box',
        borderTop: '1px solid #EEF2F7',
        bgcolor: '#fff',
        fontSize: '0.75rem',
        color: '#6B7280',
      }}
    >
      <Box sx={{ gridColumn: 2, justifySelf: 'center' }}>
        <Box
          component="nav"
          aria-label="صفحه‌بندی"
          sx={{
            display: 'inline-flex',
            alignItems: 'stretch',
            height: 32,
            border: '1px solid #E5E7EB',
            borderRadius: '0.4rem',
            overflow: 'hidden',
            bgcolor: '#fff',
          }}
        >
          <ButtonBase
            disabled={safePage1 <= 1 || total === 0}
            aria-label="صفحه قبل"
            onClick={() => onPageChange(safePage1 - 2)}
            sx={cellSx}
          >
            <ChevronRightIcon sx={{ fontSize: 16 }} />
          </ButtonBase>
          {pages.map((item, idx) =>
            item === '…' ? (
              <Box
                key={`e-${idx}`}
                aria-hidden
                sx={{
                  ...cellSx,
                  cursor: 'default',
                  color: '#9CA3AF',
                  fontWeight: 700,
                  '&:hover': { bgcolor: '#fff', color: '#9CA3AF' },
                }}
              >
                …
              </Box>
            ) : (
              <ButtonBase
                key={item}
                aria-label={`صفحه ${faDigits(item)}`}
                aria-current={item === safePage1 ? 'page' : undefined}
                onClick={() => {
                  if (item !== safePage1) onPageChange(item - 1);
                }}
                className={item === safePage1 ? 'is-active' : undefined}
                sx={cellSx}
              >
                {faDigits(item)}
              </ButtonBase>
            ),
          )}
          <ButtonBase
            disabled={safePage1 >= totalPages || total === 0}
            aria-label="صفحه بعد"
            onClick={() => onPageChange(safePage1)}
            sx={cellSx}
          >
            <ChevronLeftIcon sx={{ fontSize: 16 }} />
          </ButtonBase>
        </Box>
      </Box>

      <Stack
        direction="row"
        alignItems="center"
        gap={1.1}
        sx={{ gridColumn: 3, justifySelf: 'end', minWidth: 0, flexWrap: 'nowrap' }}
      >
        <Stack direction="row" alignItems="center" gap={1} sx={{ flexShrink: 0 }}>
          <Typography component="span" sx={{ color: '#9CA3AF', fontSize: '0.7rem', fontWeight: 500, whiteSpace: 'nowrap' }}>
            تعداد در صفحه
          </Typography>
          <Select
            size="small"
            value={pageSize}
            aria-label="تعداد در صفحه"
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            sx={{
              height: 32,
              minWidth: 104,
              fontSize: '0.75rem',
              fontWeight: 650,
              fontVariantNumeric: 'tabular-nums',
              bgcolor: '#fff',
              borderRadius: '0.4rem',
              '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E5E7EB' },
              '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#D1D5DB' },
              '& .MuiSelect-select': { py: 0, display: 'flex', alignItems: 'center', height: 32, boxSizing: 'border-box' },
            }}
          >
            {pageSizes.map((size) => (
              <MenuItem key={size} value={size} sx={{ fontSize: '0.8rem', fontVariantNumeric: 'tabular-nums' }}>
                {faDigits(size)} تایی
              </MenuItem>
            ))}
          </Select>
        </Stack>
        <Typography
          component="span"
          sx={{
            fontVariantNumeric: 'tabular-nums',
            color: '#6B7280',
            fontSize: '0.75rem',
            fontWeight: 500,
            whiteSpace: 'nowrap',
          }}
        >
          {total === 0
            ? 'موردی برای نمایش نیست'
            : `نمایش ${faDigits(from)} تا ${faDigits(to)} از ${faDigits(total)}`}
        </Typography>
      </Stack>
    </Box>
  );
}

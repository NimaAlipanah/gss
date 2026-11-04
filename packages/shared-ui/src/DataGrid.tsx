import type { ReactNode } from 'react';
import { Table, TableRow, TableCell, TableCellBold, TableHeaderCell } from './Table';
import { Box } from '@mui/material';
import { useComponentAccessAllowed, type ComponentAccessSpec } from './routeAccess';

export interface DataGridColumn<T> {
  key: string;
  label: string;
  /** محتوای سفارشی برای سلول هدر (th) این ستون؛ در صورت تعریف به‌جای label نمایش داده می‌شود */
  headerRender?: ReactNode;
  /** index از ۰ شروع می‌شود؛ برای ستون ردیف از index + ۱ استفاده کنید */
  render?: (row: T, index: number) => ReactNode;
  headerClassName?: string;
  cellClassName?: string;
  /** استایل MUI sx برای سلول (مثلاً direction: 'ltr') */
  cellSx?: object;
  bold?: boolean;
  width?: number;
}

export interface DataGridProps<T> {
  columns: DataGridColumn<T>[];
  data: T[];
  keyExtractor: (row: T) => string | number;
  /** برای گیت IAM روی اکشن‌ها از `IconButton` شِیرد-ui با propهای `componentAccess` استفاده کنید. */
  actions?: (row: T) => ReactNode;
  /** با کلیک روی ستون نام/عنوان به جزئیات برود؛ کلید ستون (مثلاً 'name' یا 'title') */
  onDetailClick?: (row: T) => void;
  /** کلید ستونی که با کلیک روی آن onDetailClick فراخوانی شود؛ پیش‌فرض 'name' */
  detailColumnKey?: string;
  wrapperClassName?: string;
  componentAccess?: ComponentAccessSpec;
  componentAccessDenied?: 'hide' | 'disable';
}

export function DataGrid<T>({
  columns,
  data,
  keyExtractor,
  actions,
  onDetailClick,
  detailColumnKey = 'name',
  wrapperClassName,
  componentAccess,
  componentAccessDenied = 'hide',
}: DataGridProps<T>) {
  const { hasGate, allowed } = useComponentAccessAllowed(componentAccess);

  if (hasGate && componentAccessDenied === 'hide' && !allowed) {
    return null;
  }

  const deniedDisabled = hasGate && componentAccessDenied === 'disable' && !allowed;

  const table = (
    <Table
      wrapperClassName={wrapperClassName}
      header={
        <>
          {columns.map((col) => (
            <TableHeaderCell key={col.key} className={col.headerClassName}>
              {col.headerRender !== undefined ? col.headerRender : col.label}
            </TableHeaderCell>
          ))}
          {actions && (
            <TableHeaderCell sx={{ minWidth: 112 }}>عملیات</TableHeaderCell>
          )}
        </>
      }
    >
      {data.map((row, index) => (
        <TableRow key={String(keyExtractor(row))}>
          {columns.map((col) => {
            const raw = col.render
              ? col.render(row, index)
              : (row as Record<string, unknown>)[col.key];
            const content: ReactNode =
              raw !== undefined && raw !== null ? (raw as ReactNode) : '—';
            const Cell = col.bold ? TableCellBold : TableCell;
            const isDetailColumn = onDetailClick && col.key === detailColumnKey;
            return (
              <Cell key={col.key} className={col.cellClassName} sx={col.cellSx}>
                {isDetailColumn ? (
                  <Box
                    component="span"
                    onClick={() => onDetailClick(row)}
                    sx={{
                      cursor: 'pointer',
                      color: 'primary.main',
                      '&:hover': { textDecoration: 'underline' },
                    }}
                  >
                    {content}
                  </Box>
                ) : (
                  content
                )}
              </Cell>
            );
          })}
          {actions && (
            <TableCell>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>{actions(row)}</Box>
            </TableCell>
          )}
        </TableRow>
      ))}
    </Table>
  );

  if (deniedDisabled) {
    return (
      <Box sx={{ opacity: 0.5, pointerEvents: 'none', userSelect: 'none' }} aria-disabled>
        {table}
      </Box>
    );
  }

  return table;
}

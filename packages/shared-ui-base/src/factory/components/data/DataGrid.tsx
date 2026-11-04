import type { ReactNode } from 'react';
import type { BaseBoxProps, DataGridProps, TableHeaderCellProps, TableCellProps, TableProps, TableRowProps } from '../../../types';
import { useComponentAccessAllowed } from '../../../helpers';


export function DataGridFactory({
  Table,
  TableRow,
  TableCell,
  TableCellBold,
  TableHeaderCell,
  BaseBox,
}: {
  Table: React.ComponentType<TableProps>;
  TableRow: React.ComponentType<TableRowProps>;
  TableCell: React.ComponentType<TableCellProps>;
  TableCellBold: React.ComponentType<TableCellProps>;
  TableHeaderCell: React.ComponentType<TableHeaderCellProps>;
  BaseBox: React.ComponentType<BaseBoxProps>;
}) {
  return function DataGrid<T>({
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
                    <BaseBox
                      component="span"
                      onClick={() => onDetailClick(row)}
                      sx={{
                        cursor: 'pointer',
                        color: 'primary.main',
                        '&:hover': { textDecoration: 'underline' },
                      }}
                    >
                      {content}
                    </BaseBox>
                  ) : (
                    content
                  )}
                </Cell>
              );
            })}
            {actions && (
              <TableCell>
                <BaseBox sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>{actions(row)}</BaseBox>
              </TableCell>
            )}
          </TableRow>
        ))}
      </Table>
    );

    if (deniedDisabled) {
      return (
        <BaseBox sx={{ opacity: 0.5, pointerEvents: 'none', userSelect: 'none' }} aria-disabled>
          {table}
        </BaseBox>
      );
    }

    return table;
  }

}
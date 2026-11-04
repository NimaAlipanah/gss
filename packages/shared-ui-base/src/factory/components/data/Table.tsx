import type { TableProps, TableHeaderCellProps, TableRowProps, TableCellProps } from '../../../types';
import type { BaseTableProps, BaseTableRowProps, BaseTableCellProps, BaseTableBodyProps, BaseTableContainerProps, BaseTableHeadProps, BasePaperProps } from '../../../types';


export function TableFactory({
  BaseTable,
  BaseTableRow,
  BaseTableBody,
  BaseTableContainer,
  BaseTableHead,
  BasePaper,
}: {
  BaseTable: React.ComponentType<BaseTableProps>;
  BaseTableRow: React.ComponentType<BaseTableRowProps>;
  BaseTableBody: React.ComponentType<BaseTableBodyProps>;
  BaseTableContainer: React.ComponentType<BaseTableContainerProps>;
  BaseTableHead: React.ComponentType<BaseTableHeadProps>;
  BasePaper: React.ComponentType<BasePaperProps>;
}) {
  return function Table({
    header,
    children,
    wrapperClassName,
  }: TableProps) {
    const content = (
      <BaseTable size="small" sx={{ minWidth: 400 }}>
        <BaseTableHead>
          <BaseTableRow sx={{ '& th': { backgroundColor: 'action.hover' } }}>{header}</BaseTableRow>
        </BaseTableHead>
        <BaseTableBody>{children}</BaseTableBody>
      </BaseTable>
    );
    return (
      <BaseTableContainer
        component={BasePaper}
        sx={{ borderRadius: 1, maxWidth: '100%', overflowX: 'auto' }}
        className={wrapperClassName}
      >
        {content}
      </BaseTableContainer>
    );
  }
}


export function TableHeaderCellFactory({
  BaseTableCell,
}: {
  BaseTableCell: React.ComponentType<BaseTableCellProps>;
}) {
  return function TableHeaderCell({ children, className, sx }: TableHeaderCellProps) {
    return (
      <BaseTableCell align="right" sx={{ fontWeight: 600, fontSize: '0.875rem', ...sx }} className={className}>
        {children}
      </BaseTableCell>
    );
  }
}


export function TableRowFactory({
  BaseTableRow,
}: {
  BaseTableRow: React.ComponentType<BaseTableRowProps>;
}) {
  return function TableRow({ children, className }: TableRowProps) {
    return (
      <BaseTableRow hover sx={{ '&:last-child td': { border: 0 } }} className={className}>
        {children}
      </BaseTableRow>
    );
  }
}


export function TableCellFactory({
  BaseTableCell,
}: {
  BaseTableCell: React.ComponentType<BaseTableCellProps>;
}) {
  return function TableCell({ children, className, sx }: TableCellProps) {
    return (
      <BaseTableCell align="right" sx={{ fontSize: '0.875rem', ...sx }} className={className}>
        {children}
      </BaseTableCell>
    );
  }
}

export function TableCellBoldFactory({
  BaseTableCell,
}: {
  BaseTableCell: React.ComponentType<BaseTableCellProps>;
}) {
  return function TableCellBold({ children, className, sx }: TableCellProps) {
    return (
      <BaseTableCell align="right" sx={{ fontWeight: 500, fontSize: '0.875rem', ...sx }} className={className}>
        {children}
      </BaseTableCell>
    );
  }
}
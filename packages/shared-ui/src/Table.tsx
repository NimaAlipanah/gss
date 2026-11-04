import type { ReactNode } from 'react';
import {
  Table as MuiTable,
  TableBody,
  TableCell as MuiTableCell,
  TableContainer,
  TableHead,
  TableRow as MuiTableRow,
  Paper,
} from '@mui/material';

export interface TableProps {
  header: ReactNode;
  children: ReactNode;
  className?: string;
  wrapperClassName?: string;
}

export function Table({
  header,
  children,
  wrapperClassName,
}: TableProps) {
  const content = (
    <MuiTable size="small" sx={{ minWidth: 400 }}>
      <TableHead>
        <MuiTableRow sx={{ '& th': { backgroundColor: 'action.hover' } }}>{header}</MuiTableRow>
      </TableHead>
      <TableBody>{children}</TableBody>
    </MuiTable>
  );
  return (
    <TableContainer
      component={Paper}
      sx={{ borderRadius: 1, maxWidth: '100%', overflowX: 'auto' }}
      className={wrapperClassName}
    >
      {content}
    </TableContainer>
  );
}

export interface TableHeaderCellProps {
  children: ReactNode;
  className?: string;
  sx?: object;
}

export function TableHeaderCell({ children, className, sx }: TableHeaderCellProps) {
  return (
    <MuiTableCell align="right" sx={{ fontWeight: 600, fontSize: '0.875rem', ...sx }} className={className}>
      {children}
    </MuiTableCell>
  );
}

export interface TableRowProps {
  children: ReactNode;
  className?: string;
}

export function TableRow({ children, className }: TableRowProps) {
  return (
    <MuiTableRow hover sx={{ '&:last-child td': { border: 0 } }} className={className}>
      {children}
    </MuiTableRow>
  );
}

export interface TableCellProps {
  children: ReactNode;
  className?: string;
  sx?: object;
}

export function TableCell({ children, className, sx }: TableCellProps) {
  return (
    <MuiTableCell align="right" sx={{ fontSize: '0.875rem', ...sx }} className={className}>
      {children}
    </MuiTableCell>
  );
}

export function TableCellBold({ children, className, sx }: TableCellProps) {
  return (
    <MuiTableCell align="right" sx={{ fontWeight: 500, fontSize: '0.875rem', ...sx }} className={className}>
      {children}
    </MuiTableCell>
  );
}

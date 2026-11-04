import MuiPagination from '@mui/material/Pagination';

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  siblingCount?: number;
  showFirstLast?: boolean;
  className?: string;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  siblingCount = 1,
  showFirstLast = true,
  className = '',
}: PaginationProps) {
  return (
    <nav className={className} role="navigation" aria-label="صفحه‌بندی">
      <MuiPagination
        page={page}
        count={totalPages}
        onChange={(_, p) => onPageChange(p)}
        showFirstButton={showFirstLast}
        showLastButton={showFirstLast}
        siblingCount={siblingCount}
        boundaryCount={1}
        sx={{ display: 'flex', justifyContent: 'center' }}
      />
    </nav>
  );
}

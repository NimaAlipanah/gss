import type { PaginationProps } from '../../../types';


export function PaginationFactory({ BasePagination }: { BasePagination: React.ComponentType<any> }) {
  return function Pagination({
    page,
    totalPages,
    onPageChange,
    siblingCount = 1,
    showFirstLast = true,
    className = '',
  }: PaginationProps) {
    return (
      <nav className={className} role="navigation" aria-label="صفحه‌بندی">
        <BasePagination
          page={page}
          count={totalPages}
          onChange={(_: unknown, p: number) => onPageChange(p)}
          showFirstButton={showFirstLast}
          showLastButton={showFirstLast}
          siblingCount={siblingCount}
          boundaryCount={1}
          sx={{ display: 'flex', justifyContent: 'center' }}
        />
      </nav>
    );
  };
}

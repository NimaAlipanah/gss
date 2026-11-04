import MuiBreadcrumbs from '@mui/material/Breadcrumbs';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';

export interface BreadcrumbItem {
  label: string;
  href?: string;
  to?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  separator?: React.ReactNode;
  renderItem?: (item: BreadcrumbItem, isLast: boolean) => React.ReactNode;
  className?: string;
}

export function Breadcrumbs({
  items,
  separator,
  renderItem,
  className = '',
}: BreadcrumbsProps) {
  const defaultSeparator = <NavigateNextIcon fontSize="small" sx={{ color: 'text.secondary' }} />;

  return (
    <MuiBreadcrumbs
      separator={separator ?? defaultSeparator}
      aria-label="مسیر (breadcrumb)"
      className={className}
      sx={{ fontSize: '0.875rem' }}
    >
      {items.map((item, i) => {
        const isLast = i === items.length - 1;
        if (renderItem) {
          return <span key={i}>{renderItem(item, isLast)}</span>;
        }
        const content = item.to != null
          ? <a href={item.to} style={{ color: 'inherit', textDecoration: 'none' }}>{item.label}</a>
          : item.href != null
            ? <a href={item.href} style={{ color: 'inherit', textDecoration: 'none' }}>{item.label}</a>
            : item.label;
        return (
          <span key={i} style={{ fontWeight: isLast ? 600 : 400, color: 'inherit' }}>
            {content}
          </span>
        );
      })}
    </MuiBreadcrumbs>
  );
}

import type { BreadcrumbsProps } from '../../../types';


export function BreadcrumbsFactory({
  BaseBreadcrumbs,
  NavigateNextIcon,
}: {
  BaseBreadcrumbs: React.ComponentType<any>;
  NavigateNextIcon: React.ComponentType<any>;
}) {
  return function Breadcrumbs({
    items,
    separator,
    renderItem,
    className = '',
  }: BreadcrumbsProps) {
    const defaultSeparator = <NavigateNextIcon fontSize="small" sx={{ color: 'text.secondary' }} />;
    return (
      <BaseBreadcrumbs
        separator={separator ?? defaultSeparator}
        aria-label="مسیر (breadcrumb)"
        className={className}
        sx={{ fontSize: '0.875rem' }}
      >
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          if (renderItem) return <span key={i}>{renderItem(item, isLast)}</span>;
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
      </BaseBreadcrumbs>
    );
  };
}

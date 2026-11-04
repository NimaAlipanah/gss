import { createContext, useContext } from 'react';
import MuiIconButton from '@mui/material/IconButton';
import MuiButton from '@mui/material/Button';

/**
 * قرارداد اسپک: لایگچر snake_case فونت Material Icons (`^[a-z][a-z0-9_]*$`).
 * برای دادهٔ قدیمی PascalCase یا رقم‌دار (مثل `Inventory2`) هنوز به لایگچر تبدیل می‌شود.
 */
export function materialIconLigatureFromSpecKey(key: string): string {
  const t = key.trim();
  if (!t) return '';
  if (/^[a-z][a-z0-9_]*$/.test(t)) return t;
  if (/^[A-Z][A-Za-z0-9]*$/.test(t)) {
    return t
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
      .replace(/([a-zA-Z])(\d+)/g, '$1_$2')
      .toLowerCase();
  }
  return t.toLowerCase().replace(/\s+/g, '_');
}

function getIconNode(name: string): React.ReactNode {
  const lig = materialIconLigatureFromSpecKey(name);
  return <span className="material-icons" style={{ fontSize: 20 }}>{lig}</span>;
}

/** فقط نمایش آیکون (قالب آیکون). */
export interface IconProps {
  name: string;
  className?: string;
  /** پیکسل؛ پیش‌فرض ۲۰ */
  fontSize?: number;
  color?: string;
}

export function Icon({ name, className = '', fontSize = 20, color }: IconProps) {
  const lig = materialIconLigatureFromSpecKey(name);
  return (
    <span className={`material-icons ${className}`} style={{ fontSize, color }}>
      {lig}
    </span>
  );
}

export interface IconButtonLinkProps {
  to: string;
  children: React.ReactNode;
  className?: string;
  title?: string;
  'aria-label'?: string;
}

export const IconButtonLinkContext = createContext<React.ComponentType<IconButtonLinkProps> | null>(null);

export interface ActionButtonProps {
  icon: string;
  label: string;
  showLabel?: boolean;
  onClick?: () => void;
  to?: string;
  variant?: 'default' | 'danger';
  className?: string;
}

export function ActionButton({
  icon,
  label,
  showLabel = false,
  onClick,
  to,
  variant = 'default',
  className = '',
}: ActionButtonProps) {
  const iconNode = getIconNode(icon);
  const content = (
    <>
      {iconNode}
      {showLabel && <span style={{ marginInlineStart: 6, fontSize: 14 }}>{label}</span>}
    </>
  );

  if (to != null && to !== '') {
    const LinkComponent = useContext(IconButtonLinkContext);
    if (LinkComponent) {
      return (
        <LinkComponent to={to} className={className} title={label} aria-label={label}>
          {content}
        </LinkComponent>
      );
    }
    return (
      <a href={to} className={className} title={label} aria-label={label} style={{ display: 'inline-flex', alignItems: 'center' }}>
        {content}
      </a>
    );
  }

  if (showLabel) {
    return (
      <MuiButton
        size="small"
        onClick={onClick}
        title={label}
        aria-label={label}
        color={variant === 'danger' ? 'error' : 'primary'}
        variant={variant === 'danger' ? 'contained' : 'outlined'}
        className={className}
        sx={{ textTransform: 'none', fontWeight: 600 }}
      >
        {content}
      </MuiButton>
    );
  }

  return (
    <MuiIconButton
      onClick={onClick}
      title={label}
      aria-label={label}
      color={variant === 'danger' ? 'error' : 'default'}
      size="small"
      className={className}
    >
      {iconNode}
    </MuiIconButton>
  );
}

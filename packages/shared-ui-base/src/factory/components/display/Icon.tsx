import { createContext, useContext } from 'react';
import type { ActionButtonProps, BaseButtonProps, BaseIconButtonProps, IconButtonLinkProps, IconProps } from '../../../types';
import { materialIconLigatureFromSpecKey } from '../../../helpers';



export function IconFactory({}) {
  const materialIconsFont = '"Material Icons"';
  return function Icon({ name, className = '', fontSize = 20, color }: IconProps) {
    const lig = materialIconLigatureFromSpecKey(name);
    return (
      <span
        className={`material-icons ${className}`}
        aria-hidden
        style={{
          fontSize,
          color,
          fontFamily: materialIconsFont,
          fontWeight: 'normal',
          fontStyle: 'normal',
          lineHeight: 1,
          letterSpacing: 'normal',
          textTransform: 'none',
          display: 'inline-flex',
          alignItems: 'center',
          userSelect: 'none',
        }}
      >
        {lig}
      </span>
    );
  };
}



export const IconButtonLinkContext = createContext<React.ComponentType<IconButtonLinkProps> | null>(null);

export function ActionButtonFactory({
  BaseIconButton,
  BaseButton,
}: {
  BaseIconButton: React.ComponentType<BaseIconButtonProps>;
  BaseButton: React.ComponentType<BaseButtonProps>;
}) {

  function getIconNode(name: string): React.ReactNode {
    const lig = materialIconLigatureFromSpecKey(name);
    return (
      <span
        className="material-icons"
        aria-hidden
        style={{
          fontSize: 20,
          fontFamily: '"Material Icons"',
          lineHeight: 1,
          display: 'inline-flex',
        }}
      >
        {lig}
      </span>
    );
  }
  return function ActionButton({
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
        <BaseButton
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
        </BaseButton>
      );
    }

    return (
      <BaseIconButton
        onClick={onClick}
        title={label}
        aria-label={label}
        color={variant === 'danger' ? 'error' : 'default'}
        size="small"
        className={className}
      >
        {iconNode}
      </BaseIconButton>
    );
  }
}

import type { LinkProps, SxProps, Theme } from '../../../types';


export function LinkFactory({ BaseLink }: { BaseLink: React.ComponentType<any> }) {
  return function Link({
    href,
    children,
    variant = 'default',
    className = '',
    target,
    rel,
    sx: sxProp,
  }: LinkProps) {
    const buttonSx: SxProps<Theme> = {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 1,
      px: 1.5,
      py: 1,
      fontSize: '0.875rem',
      fontWeight: 500,
      bgcolor: 'action.hover',
      color: 'text.primary',
      '&:hover': { bgcolor: 'action.selected' },
    };
    const underline: 'always' | 'hover' | 'none' =
      sxProp != null ? 'none' : variant === 'default' ? 'hover' : 'none';
    const sx: SxProps<Theme> | undefined =
      variant === 'button'
        ? sxProp != null
          ? ([buttonSx, sxProp] as SxProps<Theme>)
          : buttonSx
        : sxProp;
    return (
      <BaseLink href={href} className={className} target={target} rel={rel} underline={underline} sx={sx}>
        {children}
      </BaseLink>
    );
  };
}

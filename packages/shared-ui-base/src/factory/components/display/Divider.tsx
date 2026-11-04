
import type { BaseBoxProps, BaseDividerProps, DividerProps, SxProps, Theme } from '../../../types';


export function DividerFactory({
  BaseDivider,
  BaseBox,
}: {
  BaseDivider: React.ComponentType<BaseDividerProps>;
  BaseBox: React.ComponentType<BaseBoxProps>;
}) {
  return function Divider({
    orientation = 'horizontal',
    children,
    textAlign = 'center',
    className = '',
    sx,
  }: DividerProps) {
    if (orientation === 'vertical') {
      return (
        <BaseDivider orientation="vertical" flexItem className={className} role="separator" sx={sx} />
      );
    }

    if (children != null) {
      const flexDirection = textAlign === 'start' ? 'row' : textAlign === 'end' ? 'row-reverse' : 'row';
      return (
        <BaseBox
          className={className}
          role="separator"
          sx={
            [
              { display: 'flex', alignItems: 'center', width: '100%', gap: 1.5, flexDirection },
              ...(sx != null ? [sx] : []),
            ] as SxProps<Theme>
          }
        >
          <BaseDivider sx={{ flex: 1 }} />
          <BaseBox component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            {children}
          </BaseBox>
          <BaseDivider sx={{ flex: 1 }} />
        </BaseBox>
      );
    }

    return <BaseDivider className={className} role="separator" sx={sx} />;
  };
}

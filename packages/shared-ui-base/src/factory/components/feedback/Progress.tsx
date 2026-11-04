import type { ProgressProps, BaseLinearProgressProps, BaseCircularProgressProps } from '../../../types';


export function ProgressFactory({
  BaseLinearProgress,
  BaseCircularProgress
}: {
  BaseLinearProgress: React.ComponentType<BaseLinearProgressProps>;
  BaseCircularProgress: React.ComponentType<BaseCircularProgressProps>;
}) {

  const sizeMap = { sm: 24, md: 40, lg: 56 };

  return function Progress({
    value,
    variant = 'linear',
    size = 'md',
    className = '',
  }: ProgressProps) {
    const clamped = value != null ? Math.min(100, Math.max(0, value)) : undefined;

    if (variant === 'linear') {
      return (
        <BaseLinearProgress
          variant={clamped == null ? 'indeterminate' : 'determinate'}
          value={clamped}
          className={className}
          sx={{ height: size === 'sm' ? 4 : size === 'md' ? 8 : 12, borderRadius: 9999 }}
        />
      );
    }

    return (
      <BaseCircularProgress
        variant={clamped == null ? 'indeterminate' : 'determinate'}
        value={clamped}
        size={sizeMap[size]}
        className={className}
      />
    );
  }
}

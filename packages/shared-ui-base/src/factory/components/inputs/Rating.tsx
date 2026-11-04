import type { RatingProps } from '../../../types';


const sizeMap = { sm: 'small', md: 'medium', lg: 'large' } as const;

export function RatingFactory({ BaseRating }: { BaseRating: React.ComponentType<any> }) {
  return function Rating({
    value,
    onChange,
    max = 5,
    precision = 1,
    readOnly = false,
    size = 'md',
    className = '',
  }: RatingProps) {
    return (
      <BaseRating
        value={value}
        onChange={(_: unknown, v: number | null) => v != null && onChange?.(v)}
        max={max}
        precision={precision}
        readOnly={readOnly}
        size={sizeMap[size]}
        className={className}
      />
    );
  };
}

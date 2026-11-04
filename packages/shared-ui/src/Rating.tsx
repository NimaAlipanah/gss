import MuiRating from '@mui/material/Rating';

export interface RatingProps {
  value: number;
  onChange?: (value: number) => void;
  max?: number;
  precision?: 0.5 | 1;
  readOnly?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeMap = { sm: 'small', md: 'medium', lg: 'large' } as const;

export function Rating({
  value,
  onChange,
  max = 5,
  precision = 1,
  readOnly = false,
  size = 'md',
  className = '',
}: RatingProps) {
  return (
    <MuiRating
      value={value}
      onChange={(_, v) => v != null && onChange?.(v)}
      max={max}
      precision={precision}
      readOnly={readOnly}
      size={sizeMap[size]}
      className={className}
    />
  );
}

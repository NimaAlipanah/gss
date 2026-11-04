import type { BaseChipProps, NewProps } from '../../../types';


export function NewFactory({ BaseChip }: { BaseChip: React.ComponentType<BaseChipProps> }) {
  return function New({ children, label = 'جدید', className = '' }: NewProps) {
    return (
      <BaseChip
        label={children ?? label}
        size="small"
        color="success"
        className={className}
        sx={{ fontWeight: 500, fontSize: '0.75rem' }}
      />
    );
  }

}

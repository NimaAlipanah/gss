import type { ButtonGroupProps } from '../../../types';


export const ButtonGroupFactory = ({ BaseButtonGroup }: any) => {
  return (function ButtonGroup({
    children,
    orientation = 'horizontal',
    attached = true,
    className = '',
  }: ButtonGroupProps) {
    return (
      <BaseButtonGroup
        orientation={orientation}
        variant={attached ? 'outlined' : 'text'}
        disableElevation
        className={className}
        role="group"
      >
        {children}
      </BaseButtonGroup>
    );
  })
}

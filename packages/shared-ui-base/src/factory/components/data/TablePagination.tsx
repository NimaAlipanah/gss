import { useComponentAccessAllowed } from '../../../helpers';
import type { BaseBoxProps, TablePaginationProps, BaseTheme, BaseTablePaginationProps } from '../../../types';


export function TablePaginationFactory({
  BaseBox,
  BaseTablePagination,
}: {
  BaseBox: React.ComponentType<BaseBoxProps>;
  BaseTablePagination: React.ComponentType<BaseTablePaginationProps>;
}) {


  function tablePaginationSelectRtlSx(theme: BaseTheme) {
    if (theme.direction !== 'rtl') return {};
    return {
      '& .MuiTablePagination-select': {
        '& .MuiInputBase-input': {
          paddingLeft: '24px',
          paddingRight: 0,
        },
      },
    };
  }

  return function TablePagination({
    componentAccess,
    componentAccessDenied = 'hide',
    component: RootComponent = 'div',
    ...rest
  }: TablePaginationProps) {
    const { hasGate, allowed } = useComponentAccessAllowed(componentAccess);

    if (hasGate && componentAccessDenied === 'hide' && !allowed) {
      return null;
    }

    const { sx, ...restWithoutSx } = rest;
    const deniedDisabled = hasGate && componentAccessDenied === 'disable' && !allowed;
    const el = (
      <BaseTablePagination
        component={RootComponent}
        {...restWithoutSx}
        sx={[tablePaginationSelectRtlSx, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
      />
    );

    if (deniedDisabled) {
      return (
        <BaseBox sx={{ opacity: 0.5, pointerEvents: 'none', userSelect: 'none' }} aria-disabled>
          {el}
        </BaseBox>
      );
    }

    return el;
  }

}
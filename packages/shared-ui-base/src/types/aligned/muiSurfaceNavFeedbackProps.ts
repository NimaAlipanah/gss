import type { ChangeEvent, ComponentPropsWithoutRef, ElementType, MouseEvent, ReactElement, ReactNode } from 'react';
import type { SxProps, Theme } from '@mui/material/styles';
import type { TabProps as MuiTabProps } from '@mui/material/Tab';
import type { TabsProps as MuiTabsProps } from '@mui/material/Tabs';
import MuiTablePagination from '@mui/material/TablePagination';
import type { ComponentAccessSpec } from './componentAccessSpec';


export interface ProgressProps {
  value?: number;
  variant?: 'linear' | 'circular';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export interface SkeletonProps {
  variant?: 'text' | 'circular' | 'rectangular' | 'rounded';
  width?: string | number;
  height?: string | number;
  animation?: 'pulse' | 'wave' | 'none';
  className?: string;
}

export interface TooltipProps {
  title: string;
  children: ReactNode;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  enterDelay?: number;
  leaveDelay?: number;
  className?: string;
  arrow?: boolean;
}

export interface CardProps {
  children: ReactNode;
  variant?: 'elevation' | 'outlined';
  className?: string;
  sx?: SxProps<Theme>;
}
export interface CardHeaderProps {
  title: ReactNode;
  subheader?: ReactNode;
  action?: ReactNode;
  className?: string;
}
export interface CardContentProps {
  children: ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}
export interface CardActionsProps {
  children: ReactNode;
  className?: string;
}

export interface LinkProps {
  href: string;
  children: ReactNode;
  variant?: 'default' | 'button';
  className?: string;
  target?: string;
  rel?: string;
  sx?: SxProps<Theme>;
}

export interface MenuItemProps {
  id?: string;
  label: ReactNode;
  icon?: string;
  disabled?: boolean;
  onClick?: () => void;
  divider?: boolean;
}
export interface MenuProps {
  trigger: ReactNode;
  items: MenuItemProps[];
  anchorOrigin?: 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';
  onClose?: () => void;
  className?: string;
}

export interface BottomNavItem {
  id: string;
  label: string;
  icon: string;
  value?: string;
}
export interface BottomNavigationProps {
  items: BottomNavItem[];
  value: string;
  onChange: (id: string, item: BottomNavItem) => void;
  showLabels?: boolean;
  className?: string;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
  to?: string;
}
export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  separator?: ReactNode;
  renderItem?: (item: BreadcrumbItem, isLast: boolean) => ReactNode;
  className?: string;
}

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  siblingCount?: number;
  showFirstLast?: boolean;
  className?: string;
}

export interface SpeedDialAction {
  id: string;
  icon: string;
  label: string;
  onClick: () => void;
}
export interface SpeedDialProps {
  actions: SpeedDialAction[];
  mainIcon?: string;
  position?: 'bottom-end' | 'bottom-start' | 'top-end' | 'top-start';
  direction?: 'up' | 'down';
  className?: string;
}

export interface StepItem {
  id: string;
  label: string;
  description?: string;
}
export interface StepperProps {
  steps: StepItem[];
  activeStepIndex: number;
  onStepClick?: (index: number) => void;
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

type SharedTabsOnChange = (...args: any[]) => void;

export type TabProps = MuiTabProps;
export interface TabsProps extends Omit<MuiTabsProps, 'onChange'> {
  onChange?: SharedTabsOnChange;
  children?: ReactNode;
}

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  anchor?: 'left' | 'right' | 'top' | 'bottom';
  width?: string;
  variant?: 'temporary' | 'persistent';
  className?: string;
}
export interface DrawerHeaderProps {
  title?: ReactNode;
  onClose?: () => void;
  className?: string;
}
export interface DrawerContentProps {
  children: ReactNode;
  className?: string;
}

type MuiTablePaginationRest = Omit<ComponentPropsWithoutRef<typeof MuiTablePagination>, 'component'>;
export type TablePaginationProps = MuiTablePaginationRest & {
  component?: ElementType;
  componentAccess?: ComponentAccessSpec;
  componentAccessDenied?: 'hide' | 'disable';
};

export interface DividerProps {
  orientation?: 'horizontal' | 'vertical';
  children?: ReactNode;
  textAlign?: 'start' | 'center' | 'end';
  className?: string;
  sx?: SxProps<Theme>;
}

export interface AvatarProps {
  src?: string | null;
  alt?: string;
  initials?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export interface BadgeProps {
  content: ReactNode;
  children: ReactNode;
  anchorOrigin?: 'top-end' | 'top-start' | 'bottom-end' | 'bottom-start';
  max?: number;
  variant?: 'default' | 'primary' | 'error';
  dot?: boolean;
  invisible?: boolean;
  className?: string;
}

export interface NewProps {
  children?: ReactNode;
  label?: string;
  className?: string;
}

export interface FloatingActionButtonProps {
  icon: string;
  onClick?: () => void;
  position?: 'bottom-end' | 'bottom-start' | 'top-end' | 'top-start';
  variant?: 'primary' | 'secondary';
  label?: string;
  className?: string;
}

export interface ButtonGroupProps {
  children: ReactNode;
  orientation?: 'horizontal' | 'vertical';
  attached?: boolean;
  className?: string;
}

export interface ToggleButtonProps {
  value: string;
  selected: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
  icon?: string;
  disabled?: boolean;
  className?: string;
}
export interface ToggleButtonGroupProps {
  value: string | string[] | null;
  /** هم‌راستا با MUI: آرگومان دوم مقدار انتخاب‌شده است (بعد از `null` بودن حذف شده). */
  onChange: (event: MouseEvent<HTMLElement>, value: string | string[] | null) => void;
  exclusive?: boolean;
  children: ReactElement<ToggleButtonProps> | ReactElement<ToggleButtonProps>[];
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

export interface TransferListItem {
  id: string;
  label: string;
  disabled?: boolean;
}
export interface TransferListProps {
  leftTitle?: string;
  rightTitle?: string;
  leftItems: TransferListItem[];
  rightItems: TransferListItem[];
  onTransfer: (from: 'left' | 'right', ids: string[]) => void;
  selectMultiple?: boolean;
  className?: string;
}

export type ChartKind = 'bar' | 'line' | 'area' | 'pie';
export type ChartSeriesSpec = {
  id?: string;
  label: string;
  data: number[];
  color?: string;
  stack?: string;
};
export interface ChartProps {
  type: ChartKind;
  title?: string;
  height?: number;
  xAxisLabels?: string[];
  series: ChartSeriesSpec[];
  pieLabels?: string[];
  showLegend?: boolean;
  className?: string;
}

export interface SwitchProps {
  label?: ReactNode;
  className?: string;
  id?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (e: ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  name?: string;
}
export interface SliderProps {
  label?: string;
  min?: number;
  max?: number;
  step?: number;
  valueLabel?: string;
  fullWidth?: boolean;
  className?: string;
  id?: string;
  value?: number | number[];
  onChange?: (e: Event, value: number | number[]) => void;
  disabled?: boolean;
}
export interface RadioOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}
export interface RadioGroupProps {
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: RadioOption[];
  label?: string;
  error?: string;
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}
export interface RatingProps {
  value: number;
  onChange?: (value: number) => void;
  max?: number;
  precision?: 0.5 | 1;
  readOnly?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

import { useState } from 'react';
import type { TransferListItem, TransferListProps } from '../../../types';


export function TransferListFactory({
  BaseBox,
  BasePaper,
  BaseList,
  BaseListItem,
  BaseListItemButton,
  BaseListItemText,
  BaseIconButton,
  BaseTypography,
}: {
  BaseBox: React.ComponentType<any>;
  BasePaper: React.ComponentType<any>;
  BaseList: React.ComponentType<any>;
  BaseListItem: React.ComponentType<any>;
  BaseListItemButton: React.ComponentType<any>;
  BaseListItemText: React.ComponentType<any>;
  BaseIconButton: React.ComponentType<any>;
  BaseTypography: React.ComponentType<any>;
}) {
  return function TransferList({
    leftTitle = 'موارد موجود',
    rightTitle = 'انتخاب‌شده',
    leftItems,
    rightItems,
    onTransfer,
    selectMultiple = true,
    className = '',
  }: TransferListProps) {
    const [leftSelected, setLeftSelected] = useState<Set<string>>(new Set());
    const [rightSelected, setRightSelected] = useState<Set<string>>(new Set());

  const toggleLeft = (id: string) => {
    setLeftSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleRight = (id: string) => {
    setRightSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const moveRight = () => {
    if (leftSelected.size === 0) return;
    onTransfer('left', [...leftSelected]);
    setLeftSelected(new Set());
  };

  const moveLeft = () => {
    if (rightSelected.size === 0) return;
    onTransfer('right', [...rightSelected]);
    setRightSelected(new Set());
  };

    const renderList = (
      items: TransferListItem[],
      selected: Set<string>,
      toggle: (id: string) => void,
      title: string
    ) => (
      <BasePaper variant="outlined" sx={{ minWidth: 192, minHeight: 192, display: 'flex', flexDirection: 'column' }}>
        <BaseTypography variant="subtitle2" sx={{ px: 1.5, py: 1, borderBottom: 1, borderColor: 'divider' }}>
          {title}
        </BaseTypography>
        <BaseList dense sx={{ flex: 1, overflow: 'auto' }}>
          {items.map((item) => (
            <BaseListItem key={item.id} disablePadding>
              <BaseListItemButton
                selected={selected.has(item.id)}
                onClick={() => !item.disabled && (selectMultiple ? toggle(item.id) : toggle(item.id))}
                disabled={item.disabled}
              >
                <BaseListItemText primary={item.label} />
              </BaseListItemButton>
            </BaseListItem>
          ))}
        </BaseList>
      </BasePaper>
    );

    return (
      <BaseBox className={className} sx={{ display: 'flex', alignItems: 'stretch', gap: 2 }}>
        {renderList(leftItems, leftSelected, toggleLeft, leftTitle)}
        <BaseBox sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 1 }}>
          <BaseIconButton onClick={moveRight} disabled={leftSelected.size === 0} aria-label="انتقال به راست">
            <span className="material-icons">chevron_right</span>
          </BaseIconButton>
          <BaseIconButton onClick={moveLeft} disabled={rightSelected.size === 0} aria-label="انتقال به چپ">
            <span className="material-icons">chevron_left</span>
          </BaseIconButton>
        </BaseBox>
        {renderList(rightItems, rightSelected, toggleRight, rightTitle)}
      </BaseBox>
    );
  };
}

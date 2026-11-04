import { useState } from 'react';
import {
  Box,
  Paper,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  IconButton,
  Typography,
} from '@mui/material';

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

export function TransferList({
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
    <Paper variant="outlined" sx={{ minWidth: 192, minHeight: 192, display: 'flex', flexDirection: 'column' }}>
      <Typography variant="subtitle2" sx={{ px: 1.5, py: 1, borderBottom: 1, borderColor: 'divider' }}>
        {title}
      </Typography>
      <List dense sx={{ flex: 1, overflow: 'auto' }}>
        {items.map((item) => (
          <ListItem key={item.id} disablePadding>
            <ListItemButton
              selected={selected.has(item.id)}
              onClick={() => !item.disabled && (selectMultiple ? toggle(item.id) : toggle(item.id))}
              disabled={item.disabled}
            >
              <ListItemText primary={item.label} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Paper>
  );

  return (
    <Box className={className} sx={{ display: 'flex', alignItems: 'stretch', gap: 2 }}>
      {renderList(leftItems, leftSelected, toggleLeft, leftTitle)}
      <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 1 }}>
        <IconButton onClick={moveRight} disabled={leftSelected.size === 0} aria-label="انتقال به راست">
          <span className="material-icons">chevron_right</span>
        </IconButton>
        <IconButton onClick={moveLeft} disabled={rightSelected.size === 0} aria-label="انتقال به چپ">
          <span className="material-icons">chevron_left</span>
        </IconButton>
      </Box>
      {renderList(rightItems, rightSelected, toggleRight, rightTitle)}
    </Box>
  );
}

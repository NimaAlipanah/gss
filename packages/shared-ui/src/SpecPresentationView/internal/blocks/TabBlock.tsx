import { useState } from 'react';
import { Box, Tab as MuiTab, Tabs as MuiTabs } from '@mui/material';
import { getOrderedPresentationChildren } from './valueHelpers';
import type { PresentationNodeRenderProps } from './types';

/** Each direct child is one tab panel; only the active subtree is rendered. */
export function TabBlock({ node, renderChild }: PresentationNodeRenderProps) {
  const [active, setActive] = useState(0);
  const tabs = getOrderedPresentationChildren(node);

  if (tabs.length === 0) {
    return null;
  }

  const safeIndex = Math.min(active, tabs.length - 1);
  const activeNode = tabs[safeIndex]!;

  return (
    <Box sx={{ width: '100%' }}>
      <MuiTabs
        value={safeIndex}
        onChange={(_, v) => setActive(Number(v))}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ borderBottom: 1, borderColor: 'divider', mb: 1 }}
      >
        {tabs.map((t, i) => (
          <MuiTab key={t.id} label={t.id} value={i} />
        ))}
      </MuiTabs>
      <Box role="tabpanel" sx={{ pt: 1 }}>
        {renderChild(activeNode)}
      </Box>
    </Box>
  );
}

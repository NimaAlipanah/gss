import type { ReactNode } from 'react';
import { Typography } from '@mui/material';
import { DefaultChildLayout } from './blocks/DefaultChildLayout';
import { renderContentBlock } from './blocks/contentBlocks';
import { renderDataAndActionBlock } from './blocks/dataAndActionBlocks';
import { ShellSidebarNavBlock } from './blocks/shellSidebarNavBlock';
import { getOrderedPresentationChildren } from './blocks/valueHelpers';
import { renderStructuralBlock } from './blocks/structuralBlocks';
import type { PresentationNodeRenderProps } from './blocks/types';

export function renderPresentationNodeType(props: PresentationNodeRenderProps): ReactNode {
  const { node, renderChild } = props;
  const childNodes = getOrderedPresentationChildren(node);

  if (node.type === 'shell-sidebar-nav') {
    return <ShellSidebarNavBlock node={node} />;
  }

  const structural = renderStructuralBlock(props);
  if (structural != null) {
    return structural;
  }

  const dataBlock = renderDataAndActionBlock(props);
  if (dataBlock != null) {
    if (node.type === 'button-group') {
      return dataBlock;
    }
    return (
      <>
        {dataBlock}
        {childNodes.length > 0 ? (
          <DefaultChildLayout node={node} renderChild={renderChild} />
        ) : null}
      </>
    );
  }

  const contentBlock = renderContentBlock(props);
  if (contentBlock != null) {
    return (
      <>
        {contentBlock}
        {childNodes.length > 0 ? (
          <DefaultChildLayout node={node} renderChild={renderChild} />
        ) : null}
      </>
    );
  }

  return (
    <Typography variant="body2" color="error" component="div">
      نوع نود پشتیبانی نشده: <code>{node.type}</code>
    </Typography>
  );
}

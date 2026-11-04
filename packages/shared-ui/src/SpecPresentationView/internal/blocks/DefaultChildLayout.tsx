import { Fragment, type ReactNode } from 'react';
import { PresentationLayoutBox } from '../PresentationLayoutBox';
import { getLayoutChildFlexById, getOrderedPresentationChildren } from './valueHelpers';
import type { PresentationNodeRenderProps } from './types';

/**
 * Default arrangement of `node.components` using optional grid/stack layout.
 */
export function DefaultChildLayout({ node, renderChild }: PresentationNodeRenderProps): ReactNode {
  const children = getOrderedPresentationChildren(node);
  if (children.length === 0) {
    return null;
  }
  const orderedChildIds = children.map((c) => c.id);
  return (
    <PresentationLayoutBox
      layout={node.layout}
      orderedChildIds={orderedChildIds}
      childFlexById={getLayoutChildFlexById(node)}
    >
      {children.map((c) => (
        <Fragment key={c.id}>{renderChild(c)}</Fragment>
      ))}
    </PresentationLayoutBox>
  );
}

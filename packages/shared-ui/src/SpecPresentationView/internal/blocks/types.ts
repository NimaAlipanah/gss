import type { ReactNode } from 'react';
import type { PresentationNode } from '../../presentationTypes';

export type PresentationRenderChild = (child: PresentationNode) => ReactNode;

export type PresentationNodeRenderProps = {
  node: PresentationNode;
  renderChild: PresentationRenderChild;
};

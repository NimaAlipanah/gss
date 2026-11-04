import { describe, expect, it } from 'vitest';
import type { PresentationNode } from '../presentationTypes';
import { applyPresentationNodeStateVariants } from './stateVariants';

describe('applyPresentationNodeStateVariants', () => {
  it('applies the highest-priority matching variant patch', () => {
    const node: PresentationNode = {
      id: 'card_1',
      type: 'card',
      style: {
        borderColor: 'neutral.300',
        padding: 12,
      },
      stateVariants: [
        {
          id: 'loading',
          when: { field: 'isLoading', operator: 'eq', value: true },
          priority: 10,
          patch: {
            style: {
              opacity: 0.6,
            },
          },
        },
        {
          id: 'error',
          when: { field: 'hasError', operator: 'eq', value: true },
          priority: 20,
          patch: {
            style: {
              borderColor: 'red.500',
            },
            layout: {
              kind: 'stack',
              direction: 'vertical',
              children: [],
            },
          },
        },
      ],
    };

    const resolved = applyPresentationNodeStateVariants(node, {
      isLoading: true,
      hasError: true,
    });

    expect(resolved.style).toEqual({
      borderColor: 'red.500',
      padding: 12,
    });
    expect(resolved.layout).toEqual({
      kind: 'stack',
      direction: 'vertical',
      children: [],
    });
  });

  it('keeps the original node when no variant matches', () => {
    const node: PresentationNode = {
      id: 'card_2',
      type: 'card',
      content: 'base',
      stateVariants: [
        {
          id: 'selected',
          when: { field: 'isSelected', operator: 'eq', value: true },
          patch: {
            content: 'selected',
          },
        },
      ],
    };

    const resolved = applyPresentationNodeStateVariants(node, { isSelected: false });
    expect(resolved).toBe(node);
  });
});

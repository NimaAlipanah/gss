import { describe, expect, it } from 'vitest';
import type { Palette } from '@mui/material/styles';
import type { PresentationNode } from './presentationTypes';
import {
  expandPresentationTemplateInstance,
  remapTemplateNodeIds,
  substitutePresentationPlaceholders,
} from './expandPresentationTemplate';

describe('expandPresentationTemplate', () => {
  it('substitutes {{keys}} in nested strings', () => {
    const data = { a: 'X', b: 2 };
    expect(substitutePresentationPlaceholders('{{a}}-{{b}}', data)).toBe('X-2');
    expect(substitutePresentationPlaceholders('{{ a }}', data)).toBe('X');
    expect(substitutePresentationPlaceholders({ x: '{{a}}' }, data)).toEqual({ x: 'X' });
  });

  it('prefers flat own keys over dot path (theme.color.*)', () => {
    const data: Record<string, unknown> = {
      'theme.color.primary': '#00f',
      theme: { color: { primary: '#f00' } },
    };
    expect(substitutePresentationPlaceholders('{{theme.color.primary}}', data)).toBe('#00f');
  });

  it('resolves {{dot.path}} from nested values when no flat key', () => {
    const data: Record<string, unknown> = { app: { user: { username: 'jdoe', displayName: 'Jane' } } };
    expect(substitutePresentationPlaceholders('{{app.user.username}}', data)).toBe('jdoe');
    expect(substitutePresentationPlaceholders('Hi {{app.user.displayName}}', data)).toBe('Hi Jane');
  });

  it('remaps template root ids to instance id', () => {
    const tree = {
      id: 'tpl_root',
      nested: [{ id: 'tpl_root_a' }, { id: 'other' }],
    };
    remapTemplateNodeIds(tree, 'tpl_root', 'inst');
    expect(tree).toEqual({
      id: 'inst',
      nested: [{ id: 'inst_a' }, { id: 'other' }],
    });
  });

  it('expands ds_action-style template', () => {
    const templateRoot: PresentationNode = {
      id: 'ds_action_template_card',
      type: 'card',
      components: [
        {
          id: 'ds_action_template_card_title',
          type: 'typography',
          content: '{{ds_action_template_card_title}}',
        },
      ],
    };
    const instance: PresentationNode = {
      id: 'ds_action_review',
      type: 'template',
      template: 'ds_action_template_card',
      templateData: {
        ds_action_template_card_title: 'سلام',
      },
    };
    const out = expandPresentationTemplateInstance(instance, templateRoot);
    expect(out.id).toBe('ds_action_review');
    expect(out.components?.[0]?.id).toBe('ds_action_review_title');
    expect(out.components?.[0]?.content).toBe('سلام');
  });

  it('resolves {{theme.color.warning}} nested in templateData', () => {
    const templateRoot: PresentationNode = {
      id: 'ds_metric_template_card',
      type: 'card',
      components: [
        {
          id: 'ds_metric_template_card_icon',
          type: 'icon',
          name: 'warning',
          style: { color: '{{ds_metric_template_card_icon_color}}', fontSize: 24 },
        },
      ],
    };
    const instance: PresentationNode = {
      id: 'metric_warn',
      type: 'template',
      template: 'ds_metric_template_card',
      templateData: {
        ds_metric_template_card_icon_color: '{{theme.color.warning}}',
      },
    };
    const palette = {
      mode: 'light',
      primary: { main: '#111' },
      secondary: { main: '#222' },
      error: { main: '#333' },
      warning: { main: '#f59e0b' },
      success: { main: '#444' },
      info: { main: '#555' },
      text: { primary: '#000', secondary: '#666' },
      background: { default: '#fff', paper: '#fff' },
      divider: 'rgba(0,0,0,0.12)',
    } as Palette;
    const out = expandPresentationTemplateInstance(instance, templateRoot, { palette });
    const icon = out.components?.find((c) => c.type === 'icon');
    expect((icon?.style as { color?: string })?.color).toBe('#f59e0b');
  });

  it('merges rowValues so nested {{metric}} placeholders resolve', () => {
    const templateRoot: PresentationNode = {
      id: 'metric_tpl',
      type: 'card',
      components: [
        {
          id: 'metric_tpl_val',
          type: 'typography',
          content: '{{ds_metric_template_card_value}}',
        },
      ],
    };
    const instance: PresentationNode = {
      id: 'inst_prereg',
      type: 'template',
      template: 'metric_tpl',
      templateData: {
        ds_metric_template_card_value: '{{ds_metric_prereg_count}}',
      },
    };
    const out = expandPresentationTemplateInstance(instance, templateRoot, {
      rowValues: { ds_metric_prereg_count: '۴۲' },
    });
    expect(out.components?.[0]?.content).toBe('۴۲');
  });
});

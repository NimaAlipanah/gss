import { describe, expect, it } from 'vitest';
import type { BasePalette } from '../../types';
import type { PresentationNode } from '../../types';
import {
  expandPresentationTemplateInstance,
  remapTemplateNodeIds,
  resolvePresentationPlaceholderTree,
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

  it('resolves array index segments in dot paths (schools.topSchools.0.name)', () => {
    const data: Record<string, unknown> = {
      schools: {
        topSchools: [{ name: 'دبستان حکمت', registered: 28, capacity: 26, occupancy: 93 }],
      },
    };
    expect(substitutePresentationPlaceholders('{{schools.topSchools.0.name}}', data)).toBe('دبستان حکمت');
    expect(
      substitutePresentationPlaceholders('{{schools.topSchools.0.registered}} / {{schools.topSchools.0.capacity}}', data, {
        usePersianDigits: true,
      }),
    ).toBe('۲۸ / ۲۶');
  });

  it('does not persian-digitize nested placeholder strings in templateData chains', () => {
    const data: Record<string, unknown> = {
      district_school_name: '{{schools.topSchools.0.name}}',
      schools: {
        topSchools: [{ name: 'مدرسه شاهد', registered: 10, capacity: 25 }],
      },
    };
    const once = substitutePresentationPlaceholders('{{district_school_name}}', data, { usePersianDigits: true });
    expect(once).toBe('{{schools.topSchools.0.name}}');
    const twice = substitutePresentationPlaceholders(String(once), data, { usePersianDigits: true });
    expect(twice).toBe('مدرسه شاهد');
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
    } as BasePalette;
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

  it('does not persian-digitize hex css colors during template expand', () => {
    const templateRoot: PresentationNode = {
      id: 'metric_tpl',
      type: 'panel',
      style: { backgroundColor: '{{metric_accent}}' },
      components: [],
    };
    const instance: PresentationNode = {
      id: 'metric_inst',
      type: 'template',
      template: 'metric_tpl',
      templateData: { metric_accent: '#1976d2' },
    };
    const out = expandPresentationTemplateInstance(instance, templateRoot, {
      usePersianDigits: true,
    });
    expect((out.style as { backgroundColor?: string })?.backgroundColor).toBe('#1976d2');
  });

  it('expands district school status template with nested schools.topSchools paths', () => {
    const templateRoot: PresentationNode = {
      id: 'district_school_status_item_template',
      type: 'panel',
      components: [
        {
          id: 'district_school_status_item_template_name',
          type: 'typography',
          content: '{{district_school_name}}',
        },
        {
          id: 'district_school_status_item_template_ratio',
          type: 'typography',
          content: '{{district_school_ratio}}',
        },
        {
          id: 'district_school_status_item_template_track_fill',
          type: 'panel',
          style: { width: '{{district_school_occupancy_pct}}%' },
          components: [],
        },
      ],
    };
    const instance: PresentationNode = {
      id: 'district_school_row_0',
      type: 'template',
      template: 'district_school_status_item_template',
      templateData: {
        district_school_name: '{{schools.topSchools.0.name}}',
        district_school_ratio: '{{schools.topSchools.0.registered}} / {{schools.topSchools.0.capacity}}',
        district_school_occupancy_pct: '40',
      },
    };
    const rowValues: Record<string, unknown> = {
      schools: {
        topSchools: [
          {
            name: 'مدرسه شاهد شهید رجایی تهران',
            registered: 10,
            capacity: 25,
            occupancy: 40,
          },
        ],
      },
    };
    const out = expandPresentationTemplateInstance(instance, templateRoot, {
      rowValues,
      usePersianDigits: true,
    });
    expect(out.components?.[0]?.content).toBe('مدرسه شاهد شهید رجایی تهران');
    expect(out.components?.[1]?.content).toBe('۱۰ / ۲۵');
    expect((out.components?.[2]?.style as { width?: string })?.width).toBe('40%');
  });

  it('remaps layout.children ids when expanding district school item template', () => {
    const templateRoot: PresentationNode = {
      id: 'district_school_status_item_template',
      type: 'panel',
      components: [
        {
          id: 'district_school_status_item_template_track_outer',
          type: 'panel',
          layout: {
            kind: 'stack',
            direction: 'horizontal',
            children: [
              { id: 'district_school_status_item_template_track_fill', flex: 'auto' },
              { id: 'district_school_status_item_template_track_spacer', flex: 'grow' },
            ],
          },
          components: [
            {
              id: 'district_school_status_item_template_track_fill',
              type: 'panel',
              settings: { stackCellFill: true },
              style: { width: '{{district_school_occupancy_pct}}%' },
              components: [],
            },
            {
              id: 'district_school_status_item_template_track_spacer',
              type: 'panel',
              components: [],
            },
          ],
        },
      ],
    };
    const instance: PresentationNode = {
      id: 'district_school_row_0',
      type: 'template',
      template: 'district_school_status_item_template',
      templateData: { district_school_occupancy_pct: '93' },
    };
    const out = expandPresentationTemplateInstance(instance, templateRoot);
    const trackOuter = out.components?.[0];
    const layoutChildren = trackOuter?.layout?.children ?? [];
    expect(layoutChildren[0]).toMatchObject({
      id: 'district_school_row_0_track_fill',
      flex: 'auto',
    });
    expect(layoutChildren[1]).toMatchObject({
      id: 'district_school_row_0_track_spacer',
      flex: 'grow',
    });
    const fill = trackOuter?.components?.find((c) => c.id === 'district_school_row_0_track_fill');
    expect((fill?.style as { width?: string })?.width).toBe('93%');
  });

  it('resolvePresentationPlaceholderTree resolves nested templateData for stateVariants', () => {
    const rowValues: Record<string, unknown> = {
      schools: {
        topSchools: [{ occupancy: 93 }],
      },
    };
    const templateData = {
      district_school_occupancy_pct: '{{schools.topSchools.0.occupancy}}',
    };
    const resolved = resolvePresentationPlaceholderTree(templateData, rowValues, {
      usePersianDigits: false,
    }) as Record<string, unknown>;
    expect(resolved.district_school_occupancy_pct).toBe('93');
  });
});

import assert from 'node:assert/strict';
import { canonicalizeFlowSpec } from '../actions/flowSpec/canonicalizeFlowSpec.js';

type UnknownRecord = Record<string, unknown>;

function nodeKeys(spec: UnknownRecord): string[] {
  const nodes = (spec.nodes ?? {}) as Record<string, unknown>;
  return Object.keys(nodes);
}

function run(): void {
  // Case 1: prereg semantic ordering should be deterministic and human-friendly.
  const preregInput: UnknownRecord = {
    key: 'pre_registration.grade_01',
    nodes: {
      completed_finalized: { id: 'completed_finalized', type: 'task.end', name: 'done' },
      parent_preview_form: {
        id: 'parent_preview_form',
        type: 'task.form',
        name: 'preview',
        sort_order: 8,
      },
      route_after_parent_preview: { id: 'route_after_parent_preview', type: 'task.router', name: 'r2' },
      flow_start: { id: 'flow_start', type: 'task.start', name: 'start' },
      parent_student_profile_form: {
        id: 'parent_student_profile_form',
        type: 'task.form',
        name: 'profile',
        sort_order: 1,
      },
      completed_rejected: { id: 'completed_rejected', type: 'task.end', name: 'reject' },
    },
  };

  const preregOut = canonicalizeFlowSpec(preregInput);
  assert.deepEqual(nodeKeys(preregOut), [
    'flow_start',
    'parent_student_profile_form',
    'parent_preview_form',
    'route_after_parent_preview',
    'completed_rejected',
    'completed_finalized',
  ]);

  // Case 2: generic fallback ordering should use sort_order, then type priority, then key.
  const genericInput: UnknownRecord = {
    key: 'generic.sample',
    nodes: {
      z_end: { id: 'z_end', type: 'task.end', name: 'z' },
      m_router: { id: 'm_router', type: 'task.router', name: 'router' },
      a_form_10: { id: 'a_form_10', type: 'task.form', name: 'f10', sort_order: 10 },
      b_form_2: { id: 'b_form_2', type: 'task.form', name: 'f2', sort_order: 2 },
      start: { id: 'start', type: 'task.start', name: 'start' },
      c_form_no_sort: { id: 'c_form_no_sort', type: 'task.form', name: 'f-no-sort' },
    },
  };

  const genericOut = canonicalizeFlowSpec(genericInput);
  assert.deepEqual(nodeKeys(genericOut), [
    'b_form_2',
    'a_form_10',
    'start',
    'c_form_no_sort',
    'm_router',
    'z_end',
  ]);

  console.log('canonicalizeFlowSpec regression checks passed.');
}

run();

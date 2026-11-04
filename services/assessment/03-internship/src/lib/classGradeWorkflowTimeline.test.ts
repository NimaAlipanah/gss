import assert from 'node:assert/strict';
import test from 'node:test';
import {
  gradeFlowStartedLabelFa,
  gradeEventActionLabelFa,
} from './classGradeFlowKeys.js';
import { mergeClassGradeTimelineEventsForTest } from './classGradeWorkflowTimeline.js';

test('grade flow_started label differs by actor role', () => {
  assert.equal(
    gradeFlowStartedLabelFa('supervisor'),
    'شروع ثبت نمره توسط مربی ناظر',
  );
  assert.equal(
    gradeFlowStartedLabelFa('workshop_expert'),
    'شروع ثبت نمره توسط کارشناس کارگاه',
  );
  assert.equal(
    gradeFlowStartedLabelFa('manager'),
    'شروع ثبت نمره توسط مدیر هنرستان',
  );
});

test('gradeEventActionLabelFa uses meta entryPath for flow_started', () => {
  assert.equal(
    gradeEventActionLabelFa('flow_started', 'system', { entryPath: 'manager_direct_entry' }),
    'شروع ثبت نمره توسط مدیر هنرستان',
  );
  assert.equal(
    gradeEventActionLabelFa('flow_started', 'system', { entryPath: 'workshop_grade_entry' }),
    'شروع ثبت نمره توسط کارشناس کارگاه',
  );
});

test('hq_soft_reset action label is Persian', () => {
  assert.equal(gradeEventActionLabelFa('hq_soft_reset'), 'بازنشانی نرم توسط ستاد');
});

test('mergeClassGradeTimelineEvents prefers domain business events', () => {
  const domain = [
    {
      id: '1',
      action: 'draft_saved',
      actionFa: 'ذخیره پیش\u200cنویس',
      actorUserId: 'u1',
      actorRole: 'supervisor',
      actorRoleFa: 'مربی ناظر',
      fromStatus: 'not_started',
      toStatus: 'supervisor_draft',
      fromStatusLabel: 'شروع نشده',
      toStatusLabel: 'پیش\u200cنویس مربی',
      comment: '',
      createdAt: '2026-01-01T10:00:00.000Z',
    },
  ];
  const flow = [
    {
      id: 'f1',
      action: 'flow_step',
      actionFa: 'گام فلو',
      actorUserId: null,
      actorRole: 'system',
      actorRoleFa: 'سامانه',
      fromStatus: 'a',
      toStatus: 'b',
      fromStatusLabel: 'a',
      toStatusLabel: 'b',
      comment: '',
      createdAt: '2026-01-01T09:00:00.000Z',
    },
  ];
  const merged = mergeClassGradeTimelineEventsForTest(domain, flow);
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.action, 'draft_saved');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeLocationTimelineEventsForTest } from './locationWorkflowTimeline.js';

test('mergeLocationTimelineEvents — domain موجود → فقط domain (بدون flow-runtime)', () => {
  const domain = [
    {
      id: 'd1',
      action: 'submitted',
      actionFa: 'ارسال',
      actorUserId: 'u1',
      actorRole: 'student',
      fromStatus: 'draft',
      toStatus: 'submitted',
      comment: '',
      createdAt: '2026-07-07T22:01:44+03:30',
    },
  ];
  const flow = [
    {
      id: 'f1',
      action: 'submitted',
      actionFa: 'SUBMIT',
      actorUserId: 'u1',
      actorRole: 'student',
      fromStatus: 'a',
      toStatus: 'b',
      comment: '',
      createdAt: '2026-07-07T15:01:44.128Z',
    },
  ];
  const merged = mergeLocationTimelineEventsForTest(domain, flow);
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.id, 'd1');
  assert.equal(merged[0]?.createdAt, '2026-07-07T22:01:44+03:30');
});

test('mergeLocationTimelineEvents — بدون domain → flow', () => {
  const flow = [
    {
      id: 'f1',
      action: 'flow_started',
      actionFa: 'START',
      actorUserId: null,
      actorRole: 'system',
      fromStatus: null,
      toStatus: 'start',
      comment: '',
      createdAt: '2026-07-07T03:44:42.968Z',
    },
  ];
  const merged = mergeLocationTimelineEventsForTest([], flow);
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.id, 'f1');
});

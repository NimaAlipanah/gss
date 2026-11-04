import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildGuestTeacherRemovalImpact,
  GUEST_TEACHER_CLASS_BLOCK_MESSAGE_FA,
} from './guestTeacherRemovalImpact.js';

describe('guestTeacherRemovalImpact', () => {
  it('allows ending a guest teacher with no class', () => {
    const r = buildGuestTeacherRemovalImpact({ membershipStatus: 'active', classNames: [] });
    assert.equal(r.canRemove, true);
    assert.equal(r.nextRoute, '');
    assert.match(r.logsKeptFa, /پاک نمی‌شود/);
  });

  it('blocks when the person is still the class instructor', () => {
    const r = buildGuestTeacherRemovalImpact({
      membershipStatus: 'active',
      classNames: ['کلاس الف', 'کلاس الف'],
    });
    assert.equal(r.canRemove, false);
    assert.equal(r.blockReason, 'active_class_slot');
    assert.equal(r.message, GUEST_TEACHER_CLASS_BLOCK_MESSAGE_FA);
    assert.equal(r.nextRoute, 'class-classification');
    assert.deepEqual(r.classNames, ['کلاس الف']);
    assert.match(r.nextActionFa, /عوض کنید/);
  });
});

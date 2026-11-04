import assert from 'node:assert/strict';
import test from 'node:test';
import {
  STAFF_HOUR_CAP_MISMATCH_FA,
  clearStaffClassificationRosterStale,
  prepareStaffAssignmentFormDataForPersist,
  resolveStaffHourCapMismatchAnnouncement,
  stripClientStaffHourCapMeta,
} from './staffHourCapMismatch.js';

test('بدون تخصیص و بدون stale — بنر نشان داده نمی‌شود', () => {
  const ann = resolveStaffHourCapMismatchAnnouncement({
    allocatedHours: 0,
    storedHourCapTotal: 0,
    liveHourCapTotal: 12,
  });
  assert.equal(ann.hourCapNeedsReview, false);
  assert.equal(ann.hourCapNeedsReviewMessage, '');
});

test('سقف ذخیره‌شده با سقف زنده فرق دارد — مدیر باید بازبینی کند', () => {
  const ann = resolveStaffHourCapMismatchAnnouncement({
    hasAssignment: true,
    allocatedHours: 18,
    storedHourCapTotal: 20,
    liveHourCapTotal: 12,
  });
  assert.equal(ann.hourCapNeedsReview, true);
  assert.match(ann.hourCapNeedsReviewMessage, /۱۸|18/);
  assert.match(ann.hourCapNeedsReviewMessage, /۱۲|12/);
  assert.match(ann.hourCapNeedsReviewMessage, /۲۰|20/);
  assert.match(ann.hourCapNeedsReviewMessage, /بازبینی/);
});

test('ساعت تخصیص از سقف فعلی بیشتر است', () => {
  const ann = resolveStaffHourCapMismatchAnnouncement({
    allocatedHours: 15,
    storedHourCapTotal: 15,
    liveHourCapTotal: 10,
  });
  assert.equal(ann.hourCapNeedsReview, true);
  assert.match(ann.hourCapNeedsReviewMessage, /فرق دارد/);
});

test('پرچم stale حتی اگر سقف‌ها برابر باشند', () => {
  const ann = resolveStaffHourCapMismatchAnnouncement({
    allocatedHours: 10,
    storedHourCapTotal: 10,
    liveHourCapTotal: 10,
    formData: { classificationRosterStale: { active: true } },
  });
  assert.equal(ann.classificationRosterStaleActive, true);
  assert.equal(ann.hourCapNeedsReview, true);
  assert.equal(STAFF_HOUR_CAP_MISMATCH_FA.length > 20, true);
});

test('تخصیص ناقص بدون تغییر سقف — بنر نیست', () => {
  const ann = resolveStaffHourCapMismatchAnnouncement({
    hasAssignment: true,
    allocatedHours: 6,
    storedHourCapTotal: 12,
    liveHourCapTotal: 12,
  });
  assert.equal(ann.hourCapNeedsReview, false);
});

test('strip کلاینت نمی‌تواند پرچم stale را جعل کند', () => {
  const stripped = stripClientStaffHourCapMeta({
    adminStaffLines: [],
    classificationRosterStale: { active: false },
    hourCapNeedsReview: false,
  });
  assert.equal('classificationRosterStale' in stripped, false);
  assert.ok(Array.isArray(stripped.adminStaffLines));
});

test('ذخیره مدیر پرچم stale را خاموش می‌کند', () => {
  const next = prepareStaffAssignmentFormDataForPersist(
    { classificationRosterStale: { active: true, previousStudentCount: 8 } },
    { classificationRosterStale: { active: true }, note: 'x' },
    (existing, patch) => ({ ...(existing || {}), ...(patch || {}) }),
  );
  assert.equal((next.classificationRosterStale as { active?: boolean }).active, false);
  assert.equal((next.classificationRosterStale as { clearedOnSave?: boolean }).clearedOnSave, true);
  assert.equal(next.note, 'x');
  assert.equal(clearStaffClassificationRosterStale({ a: 1 }).a, 1);
});

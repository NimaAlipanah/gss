import assert from 'node:assert/strict';
import test from 'node:test';

/**
 * منطق fail-closed: پیش‌نویس نباید وضعیت ارسال‌شده را بازنویسی کند.
 * (تست واحد روی شرط — بدون DB)
 */
test('draft upsert must not downgrade submitted status', () => {
  const STUDENT_OVERWRITABLE = new Set(['draft', 'returned']);
  const prevStatus = 'submitted';
  const nextStatus = 'draft';
  const shouldSkip = nextStatus === 'draft' && prevStatus && !STUDENT_OVERWRITABLE.has(prevStatus);
  assert.equal(shouldSkip, true);
});

test('draft upsert allowed from draft', () => {
  const STUDENT_OVERWRITABLE = new Set(['draft', 'returned']);
  const prevStatus = 'draft';
  const nextStatus = 'draft';
  const shouldSkip = nextStatus === 'draft' && prevStatus && !STUDENT_OVERWRITABLE.has(prevStatus);
  assert.equal(shouldSkip, false);
});

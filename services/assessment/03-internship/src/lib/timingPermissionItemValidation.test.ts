import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeTimingPermissionItemRouting,
  validateTimingPermissionItemsForSubmit,
} from './timingPermissionItemValidation.js';

const baseItem = {
  id: 'item-1',
  state: 'draft_stage_1',
  currentStage: 1,
  periodType: 'summer',
  locationScope: 'inside_school',
  grade: '12',
  major: '15000',
  courseHours: 120,
  operationalPlan: {
    planTitle: 'برنامه تابستان',
    startDate: '1404/04/01',
    endDate: '1404/06/30',
    description: 'توضیح برنامه عملیاتی برای تابستان',
  },
};

test('normalizeTimingPermissionItemRouting — accepts valid summer inside', () => {
  const out = normalizeTimingPermissionItemRouting(baseItem, { submit: true });
  assert.equal(out.ok, true);
  if (out.ok) {
    assert.equal(out.courseRoute, 'no_hq');
    assert.equal(out.item.courseRoute, 'no_hq');
  }
});

test('normalizeTimingPermissionItemRouting — rejects forged courseRoute', () => {
  const out = normalizeTimingPermissionItemRouting(
    { ...baseItem, courseRoute: 'no_permit' },
    { submit: false },
  );
  assert.equal(out.ok, false);
});

test('normalizeTimingPermissionItemRouting — summer outside is no_permit route', () => {
  const out = normalizeTimingPermissionItemRouting(
    {
      ...baseItem,
      locationScope: 'outside_school',
      operationalPlan: {
        planTitle: 'برنامه',
        startDate: '1404/04/01',
        endDate: '1404/06/30',
      },
    },
    { submit: true },
  );
  assert.equal(out.ok, true);
  if (out.ok) assert.equal(out.courseRoute, 'no_permit');
});

test('normalizeTimingPermissionItemRouting — during_year requires description', () => {
  const out = normalizeTimingPermissionItemRouting(
    {
      ...baseItem,
      periodType: 'during_year',
      operationalPlan: {
        planTitle: 'برنامه',
        startDate: '1404/04/01',
        endDate: '1404/06/30',
        description: '',
      },
    },
    { submit: true },
  );
  assert.equal(out.ok, false);
});

test('validateTimingPermissionItemsForSubmit — empty list blocked', () => {
  const out = validateTimingPermissionItemsForSubmit([]);
  assert.equal(out.ok, false);
});

test('normalizeTimingPermissionItemRouting — accepts operationalPlan.title alias', () => {
  const out = normalizeTimingPermissionItemRouting(
    {
      ...baseItem,
      operationalPlan: {
        title: 'برنامه تابستان',
        startDate: '1404/04/01',
        endDate: '1404/06/30',
        description: 'توضیح برنامه عملیاتی برای تابستان',
      },
    },
    { submit: true },
  );
  assert.equal(out.ok, true);
});

test('normalizeTimingPermissionItemRouting — accepts item.title fallback', () => {
  const out = normalizeTimingPermissionItemRouting(
    {
      ...baseItem,
      title: 'عنوان مجوز از آیتم',
      operationalPlan: {
        startDate: '1404/04/01',
        endDate: '1404/06/30',
        description: 'توضیح برنامه عملیاتی برای تابستان',
      },
    },
    { submit: true },
  );
  assert.equal(out.ok, true);
});

test('validateTimingPermissionItemsForSubmit — invalid periodType blocked', () => {
  const out = validateTimingPermissionItemsForSubmit([
    { ...baseItem, periodType: 'winter' },
  ]);
  assert.equal(out.ok, false);
});

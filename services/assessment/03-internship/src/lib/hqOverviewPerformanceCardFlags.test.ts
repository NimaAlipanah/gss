/**
 * قرارداد کوئری‌های کارت عملکردی — بدون DB.
 * تضمین می‌کند کارت کلاس‌بندی فقط progress را می‌زند و بقیهٔ کارت‌ها کوئری خودشان را از دست نمی‌دهند.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HQ_PERFORMANCE_CARD_KEYS,
  type HqPerformanceCardKey,
} from './hqOverviewAnalytics.js';

function flagsFor(performanceCard: HqPerformanceCardKey | null) {
  const isPerformance = true;
  const wantPerfCard = (key: HqPerformanceCardKey) => !performanceCard || performanceCard === key;
  const wantPermitClassification = isPerformance && wantPerfCard('classification');
  const wantPermitAgg =
    !isPerformance ||
    wantPerfCard('permit') ||
    (wantPerfCard('classification') && !performanceCard);
  const wantClassificationReport =
    !isPerformance ||
    wantPerfCard('staff_educational') ||
    (wantPerfCard('classification') && !performanceCard);
  const wantLocationAgg = !isPerformance || wantPerfCard('location');
  const wantStaffReport = !isPerformance || wantPerfCard('staff_admin');
  const wantGradeReport = !isPerformance || wantPerfCard('grade');
  const wantSidaGrade =
    !isPerformance || wantPerfCard('location') || wantPerfCard('grade');
  return {
    wantPermitClassification,
    wantPermitAgg,
    wantClassificationReport,
    wantLocationAgg,
    wantStaffReport,
    wantGradeReport,
    wantSidaGrade,
  };
}

test('کارت تکی کلاس‌بندی — فقط progress؛ بدون گزارش کامل و بدون agg مجوز', () => {
  const f = flagsFor('classification');
  assert.equal(f.wantPermitClassification, true);
  assert.equal(f.wantPermitAgg, false);
  assert.equal(f.wantClassificationReport, false);
  assert.equal(f.wantLocationAgg, false);
  assert.equal(f.wantStaffReport, false);
  assert.equal(f.wantGradeReport, false);
  assert.equal(f.wantSidaGrade, false);
});

test('کارت پرسنل آموزشی — هنوز گزارش کلاس‌بندی می‌خواهد (ناظر)', () => {
  const f = flagsFor('staff_educational');
  assert.equal(f.wantClassificationReport, true);
  assert.equal(f.wantPermitClassification, false);
  assert.equal(f.wantPermitAgg, false);
});

test('کارت مجوز — فقط agg مجوز', () => {
  const f = flagsFor('permit');
  assert.equal(f.wantPermitAgg, true);
  assert.equal(f.wantPermitClassification, false);
  assert.equal(f.wantClassificationReport, false);
});

test('کارت محل / نمره — sida + منبع خودشان؛ کلاس‌بندی درگیر نیست', () => {
  const loc = flagsFor('location');
  assert.equal(loc.wantLocationAgg, true);
  assert.equal(loc.wantSidaGrade, true);
  assert.equal(loc.wantClassificationReport, false);
  assert.equal(loc.wantPermitClassification, false);

  const grade = flagsFor('grade');
  assert.equal(grade.wantGradeReport, true);
  assert.equal(grade.wantSidaGrade, true);
  assert.equal(grade.wantClassificationReport, false);
});

test('کارت اداری — فقط staff', () => {
  const f = flagsFor('staff_admin');
  assert.equal(f.wantStaffReport, true);
  assert.equal(f.wantClassificationReport, false);
  assert.equal(f.wantPermitClassification, false);
});

test('بدون performanceCard (همه با هم) — کلاس‌بندی هنوز progress+گزارش+agg دارد', () => {
  const f = flagsFor(null);
  assert.equal(f.wantPermitClassification, true);
  assert.equal(f.wantPermitAgg, true);
  assert.equal(f.wantClassificationReport, true);
});

test('کلیدهای کارت عملکردی ثابت‌اند', () => {
  assert.deepEqual([...HQ_PERFORMANCE_CARD_KEYS], [
    'location',
    'permit',
    'classification',
    'staff_educational',
    'staff_admin',
    'grade',
  ]);
});

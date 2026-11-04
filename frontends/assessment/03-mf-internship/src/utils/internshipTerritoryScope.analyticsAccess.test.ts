/**
 * صفحهٔ گزارش‌های تحلیلی نباید با ماتریس opt-in ماژول قفل شود
 * (منو از قبل باز است؛ سیاست runtime تعیین می‌کند کدام گزارش باز است).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { InternshipModuleAccessConfig } from './internshipModuleAccess';
import {
  provincePathFromOrganPath,
  regionPathFromOrganPath,
  resolveTerritoryReportScope,
  territoryReportModuleAccess,
} from './internshipTerritoryScope';

const HQ = 'apps.internship.roles.hq@IR2O2';
const REGION = 'apps.internship.roles.region-expert@IR2O2O8O1';
/** مسیر واقعی ناحیه (سگمنت دوم با O بزرگ) — قبلاً regex /i استان را برابر خود منطقه می‌گرفت */
const REGION_TEHRAN_LIKE = 'apps.internship.roles.region-expert@IR2O2O8Oh';
const PROVINCE = 'apps.internship.roles.province-expert@IR2O2O8';

/** ماتریس خالی / بدون grant برای ماژول‌های analytics — قبلاً canView=false می‌شد */
const emptyOptInConfig: InternshipModuleAccessConfig = {
  byRoleSpec: {
    'apps.internship.roles.hq': {},
    'apps.internship.roles.region-expert': {},
    'apps.internship.roles.province-expert': {},
  },
};

test('territoryReportModuleAccess — کارشناس ستاد با ماتریس خالی هم canView گزارش دارد', () => {
  const access = territoryReportModuleAccess('workflows/hq-analytics', emptyOptInConfig, [HQ]);
  assert.equal(access.canView, true);
  assert.equal(access.scope.actor, 'hq');
});

test('territoryReportModuleAccess — کارشناس منطقه و استان هم canView گزارش دارند', () => {
  assert.equal(
    territoryReportModuleAccess('workflows/hq-analytics', emptyOptInConfig, [REGION]).canView,
    true,
  );
  assert.equal(
    territoryReportModuleAccess('workflows/hq-analytics', emptyOptInConfig, [PROVINCE]).canView,
    true,
  );
});

test('provincePathFromOrganPath — O8Oh دو سگمنت است نه یک (بدون flag i حریص)', () => {
  assert.equal(provincePathFromOrganPath('IR2O2O8Oh'), 'IR2O2O8');
  assert.equal(regionPathFromOrganPath('IR2O2O8Oh'), 'IR2O2O8Oh');
  assert.equal(provincePathFromOrganPath('IR2O2O8OhO3w'), 'IR2O2O8');
  assert.equal(regionPathFromOrganPath('IR2O2O8OhO3w'), 'IR2O2O8Oh');
});

test('resolveTerritoryReportScope — کارشناس ناحیه IR2O2O8Oh استان والد IR2O2O8 می‌گیرد', () => {
  const scope = resolveTerritoryReportScope([REGION_TEHRAN_LIKE]);
  assert.equal(scope.actor, 'region');
  assert.equal(scope.organPath, 'IR2O2O8Oh');
  assert.equal(scope.provincePath, 'IR2O2O8');
  assert.equal(scope.regionPath, 'IR2O2O8Oh');
});

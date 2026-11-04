import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cadreHrmAllowedPaths,
  cadreUproAllowedPaths,
  cadreUproOrganRandIds,
  classifySchoolCadreMember,
  isAdministrativeStaffAssignmentEligible,
  isCadreProfileActiveForCurrentYear,
} from './schoolCadreRoster.js';

test('isCadreProfileActiveForCurrentYear — meta[year].status = 1', () => {
  assert.equal(isCadreProfileActiveForCurrentYear({ '1404': { status: 1 } }, '1404'), true);
  assert.equal(isCadreProfileActiveForCurrentYear({ '1404': { status: 0 } }, '1404'), false);
  assert.equal(isCadreProfileActiveForCurrentYear({}, '1404'), false);
});

test('classifySchoolCadreMember — educational vs administrative', () => {
  assert.deepEqual(
    classifySchoolCadreMember({
      hrmDesc: 'هنرآموز',
      uproBranches: ['apps.internship.roles.supervisor'],
    }),
    {
      isEducational: true,
      isAdministrative: false,
      educationalRole: 'supervisor',
      kind: 'educational',
    },
  );

  assert.deepEqual(
    classifySchoolCadreMember({
      hrmDesc: 'معاون فنی',
      uproBranches: ['roles.teacher'],
    }),
    {
      isEducational: false,
      isAdministrative: true,
      educationalRole: null,
      kind: 'administrative',
    },
  );
});

test('classifySchoolCadreMember — roles.teacher does not dual-list هنرآموز as admin', () => {
  assert.deepEqual(
    classifySchoolCadreMember({
      hrmDesc: 'هنرآموز',
      uproBranches: ['roles.teacher', 'apps.internship.roles.supervisor'],
    }),
    {
      isEducational: true,
      isAdministrative: false,
      educationalRole: 'supervisor',
      kind: 'educational',
    },
  );

  assert.deepEqual(
    classifySchoolCadreMember({
      hrmDesc: 'هنرآموز',
      uproBranches: ['apps.internship.roles.supervisor', 'roles.admin'],
    }),
    {
      isEducational: true,
      isAdministrative: false,
      educationalRole: 'supervisor',
      kind: 'educational',
    },
  );
});

test('classifySchoolCadreMember — دبیر / دبیردرس is not administrative', () => {
  assert.equal(
    classifySchoolCadreMember({ hrmDesc: 'دبیر', uproBranches: ['roles.teacher'] }).isAdministrative,
    false,
  );
  assert.equal(
    classifySchoolCadreMember({
      hrmDesc: 'دبیردرس تربیت بدنی',
      uproBranches: ['roles.teacher'],
    }).isAdministrative,
    false,
  );
});

test('isAdministrativeStaffAssignmentEligible — rejects forbidden and incomplete rows', () => {
  assert.equal(
    isAdministrativeStaffAssignmentEligible({
      isAdministrative: true,
      hrmOrgPositionDesc: 'معاون آموزشی',
      hrmSignificationHours: '40',
      employeeId: '26249002',
      nationalId: '9011002001',
      source: 'hrm_eblagh',
    }),
    true,
  );
  assert.equal(
    isAdministrativeStaffAssignmentEligible({
      isAdministrative: true,
      hrmOrgPositionDesc: 'استادکار',
      hrmSignificationHours: '36',
      employeeId: '1',
      nationalId: '1234567890',
      source: 'hrm_eblagh',
    }),
    false,
  );
});

test('classifySchoolCadreMember — HRM-only (no UPRO) admin vs هنرآموز', () => {
  assert.equal(
    classifySchoolCadreMember({
      hrmDesc: 'مدیر هنرستان کارودانش',
      uproBranches: [],
    }).isAdministrative,
    true,
  );
  assert.equal(
    classifySchoolCadreMember({
      hrmDesc: 'هنرآموز',
      uproBranches: [],
    }).isEducational,
    true,
  );
  assert.equal(
    classifySchoolCadreMember({
      hrmDesc: 'هنرآموز',
      uproBranches: [],
    }).isAdministrative,
    false,
  );
});

test('annex resolve — cadre comes from MainUnitCode (orgv103)', async () => {
  const { resolveCadreSourceFromAttachedListRow } = await import('./schoolCadreAnnexResolve.js');
  const r = resolveCadreSourceFromAttachedListRow({
    unitCode: '48027502',
    mainUnitCode: '95033159',
  });
  assert.equal(r.kind, 'annex');
  assert.equal(r.cadreSourceLocalId, '95033159');
});

/** هاشمی نژاد۲ (۱۲) ضمیمهٔ شهید هاشمی نژاد (۱۵) — کادر روی ضمیمه */
test('cadreUproOrganRandIds — annex vocational-on-vocational reads both organs', () => {
  const target = {
    loginOrgPath: 'IR2O2OdO8O52',
    loginOrRandId: 'annex-rand',
    cadreOrRandId: 'main-rand',
    cadreOrgPath: 'IR2O2OdO8O19',
    kind: 'annex' as const,
    annexCadreMode: 'union' as const,
  };
  assert.deepEqual(cadreUproOrganRandIds(target), ['main-rand', 'annex-rand']);
  assert.deepEqual(cadreUproAllowedPaths(target), ['IR2O2OdO8O19', 'IR2O2OdO8O52']);
  assert.deepEqual(cadreHrmAllowedPaths(target), ['IR2O2OdO8O19', 'IR2O2OdO8O52']);
});

test('cadreUproOrganRandIds — annex vocational on theoretical also dual', () => {
  const target = {
    loginOrgPath: 'IR2O2O8OhOanx',
    loginOrRandId: 'annex-rand',
    cadreOrRandId: 'main-rand',
    cadreOrgPath: 'IR2O2O8OhO3w',
    kind: 'annex' as const,
    annexCadreMode: 'union' as const,
  };
  assert.deepEqual(cadreUproOrganRandIds(target), ['main-rand', 'annex-rand']);
  assert.deepEqual(cadreUproAllowedPaths(target), ['IR2O2O8OhO3w', 'IR2O2O8OhOanx']);
});

test('cadreUproOrganRandIds — independent school uses login organ only', () => {
  const target = {
    loginOrgPath: 'IR2O2O8OhO3w',
    loginOrRandId: 'school-rand',
    cadreOrRandId: 'school-rand',
    cadreOrgPath: 'IR2O2O8OhO3w',
    kind: 'independent' as const,
    annexCadreMode: 'none' as const,
  };
  assert.deepEqual(cadreUproOrganRandIds(target), ['school-rand']);
  assert.deepEqual(cadreUproAllowedPaths(target), ['IR2O2O8OhO3w']);
  assert.deepEqual(cadreHrmAllowedPaths(target), ['IR2O2O8OhO3w']);
});

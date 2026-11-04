import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IMPROVEMENT_DEFAULT_GRADUATE_ROLE,
  ensureImprovementGraduateRole,
  ensureReportCardGraduateRole,
  filterRolesForParentTeacherAssociation,
  hasUproStudentRole,
  pickImprovementActiveRole,
  pickReportCardActiveRole,
  shouldInjectImprovementGraduateRole,
} from './personRoles';

test('shouldInjectImprovementGraduateRole: graduate candidate without UPRO', () => {
  assert.equal(shouldInjectImprovementGraduateRole([]), true);
});

test('shouldInjectImprovementGraduateRole: no inject for UPRO student', () => {
  assert.equal(
    shouldInjectImprovementGraduateRole(['roles.student@IR2O2O8Oh123']),
    false,
  );
});

test('shouldInjectImprovementGraduateRole: SSO roles.student without @ does not block', () => {
  assert.equal(shouldInjectImprovementGraduateRole([]), true);
  assert.equal(hasUproStudentRole(['roles.student']), false);
});

test('shouldInjectImprovementGraduateRole: inject for improvement staff', () => {
  assert.equal(
    shouldInjectImprovementGraduateRole(['apps.improvement.roles.hq@IR2O2']),
    true,
  );
  assert.equal(
    shouldInjectImprovementGraduateRole(['roles.admin@IR2O2O8Oh123']),
    true,
  );
});

test('ensureImprovementGraduateRole injects graduate for non-student non-staff', () => {
  const out = ensureImprovementGraduateRole([], { uproRoles: [] });
  assert.deepEqual(out, [IMPROVEMENT_DEFAULT_GRADUATE_ROLE]);
});

test('ensureImprovementGraduateRole adds graduate alongside staff roles', () => {
  const admin = 'roles.admin@IR2O2O8Oh123';
  const upro = [admin];
  const out = ensureImprovementGraduateRole(upro, { uproRoles: upro });
  assert.deepEqual(out, [admin, IMPROVEMENT_DEFAULT_GRADUATE_ROLE]);
});

test('ensureImprovementGraduateRole skips graduate for UPRO student', () => {
  const upro = ['roles.student@IR2O2O8Oh123'];
  const out = ensureImprovementGraduateRole(upro, { uproRoles: upro });
  assert.deepEqual(out, upro);
});

test('ensureReportCardGraduateRole injects graduate for school principal even with UPRO student', () => {
  const admin = 'roles.admin@IR2O2O8Oh123';
  const student = 'roles.student@IR2O2O8Oh123';
  const out = ensureReportCardGraduateRole([admin, student], { uproRoles: [admin, student] });
  assert.deepEqual(out, [admin, student, IMPROVEMENT_DEFAULT_GRADUATE_ROLE]);
});

test('pickImprovementActiveRole prefers UPRO student over graduate', () => {
  const student = 'roles.student@IR2O2O8Oh123';
  const picked = pickImprovementActiveRole([IMPROVEMENT_DEFAULT_GRADUATE_ROLE, student]);
  assert.equal(picked, student);
});

test('pickImprovementActiveRole prefers staff over injected graduate', () => {
  const admin = 'roles.admin@IR2O2O8Oh123';
  const picked = pickImprovementActiveRole([admin, IMPROVEMENT_DEFAULT_GRADUATE_ROLE]);
  assert.equal(picked, admin);
});

test('pickImprovementActiveRole picks graduate when only candidate role', () => {
  assert.equal(pickImprovementActiveRole([IMPROVEMENT_DEFAULT_GRADUATE_ROLE]), IMPROVEMENT_DEFAULT_GRADUATE_ROLE);
});

test('filterRolesForParentTeacherAssociation keeps PTA specs and cross-app app-manager', () => {
  const listed = ['apps.parent-teacher-association.roles.app-manager', 'roles.parent'];
  const roles = [
    'apps.final.roles.app-manager@IR2O2',
    'apps.parent-teacher-association.roles.pta:app-manager@IR2O2',
    'roles.parent@IR2O2O8OhO8s',
    'apps.report-card.roles.app-manager@IR2O2',
    'roles.student',
  ];
  assert.deepEqual(filterRolesForParentTeacherAssociation(roles, listed), [
    'apps.final.roles.app-manager@IR2O2',
    'apps.parent-teacher-association.roles.pta:app-manager@IR2O2',
    'roles.parent@IR2O2O8OhO8s',
  ]);
});

test('pickReportCardActiveRole prefers app-manager over injected parent roles.student', () => {
  assert.equal(
    pickReportCardActiveRole([
      'roles.student',
      'apps.report-card.roles.app-manager@IR2O2',
      'apps.improvement.roles.graduate@IR2O2',
    ]),
    'apps.report-card.roles.app-manager@IR2O2',
  );
});

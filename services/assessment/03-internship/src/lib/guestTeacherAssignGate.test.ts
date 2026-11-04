import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateGuestTeacherAssignGate } from './guestTeacherAssignGate.js';
import { DEFAULT_GUEST_TEACHER_ADD } from './guestTeacherTerritoryPolicy.js';

const territory = {
  geographicScope: DEFAULT_GUEST_TEACHER_ADD.geographicScope,
  originExport: DEFAULT_GUEST_TEACHER_ADD.originExport,
  hostImport: DEFAULT_GUEST_TEACHER_ADD.hostImport,
};

const base = {
  nationalId: '0012345678',
  personId: 'person-1',
  originSchoolOrgPath: 'IR2O2OaObOc',
  hostSchoolOrgPath: 'IR2O2OaObOd',
  alreadyOnHostCadre: false,
  activeGuestHostPath: null as string | null,
  hasActiveClass: false,
  territoryPolicy: territory,
};

test('guest teacher assign allows a different school', () => {
  assert.equal(evaluateGuestTeacherAssignGate(base).ok, true);
});

test('same school and existing cadre are rejected', () => {
  const same = evaluateGuestTeacherAssignGate({
    ...base,
    originSchoolOrgPath: base.hostSchoolOrgPath,
  });
  assert.equal(same.ok, false);
  if (!same.ok) assert.equal(same.reason, 'same_school');

  const cadre = evaluateGuestTeacherAssignGate({ ...base, alreadyOnHostCadre: true });
  assert.equal(cadre.ok, false);
  if (!cadre.ok) assert.equal(cadre.reason, 'same_school');
});

test('active class and other host block assignment', () => {
  const slot = evaluateGuestTeacherAssignGate({ ...base, hasActiveClass: true });
  assert.equal(slot.ok, false);
  if (!slot.ok) assert.equal(slot.reason, 'has_active_class');

  const other = evaluateGuestTeacherAssignGate({
    ...base,
    activeGuestHostPath: 'IR2O2OaObOe',
  });
  assert.equal(other.ok, false);
  if (!other.ok) assert.equal(other.reason, 'already_guest_other_host');
});

test('client cannot widen territory by omitting policy fields', () => {
  const blocked = evaluateGuestTeacherAssignGate({
    ...base,
    originSchoolOrgPath: 'IR2O2OgOhOi',
    territoryPolicy: {
      geographicScope: 'same_province',
      originExport: { mode: 'allow_all', paths: [] },
      hostImport: { mode: 'allow_all', paths: [] },
    },
  });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'geo_scope_province');
});

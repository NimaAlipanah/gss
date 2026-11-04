import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  activeStatusesForKind,
  checkLocationExperienceCaps,
  LOCATION_EXPERIENCE_MESSAGES,
  resolveLocationExperienceTarget,
  workplaceMatchesStudentApprovedVisit,
} from './workplaceExperienceEligibility.js';

describe('workplaceMatchesStudentApprovedVisit', () => {
  const regA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  it('matches workplace linked to approved registration', () => {
    assert.equal(
      workplaceMatchesStudentApprovedVisit(
        { source_registration_id: regA, meta: {} },
        new Set([regA]),
      ),
      true,
    );
  });

  it('matches via meta.registrationId', () => {
    assert.equal(
      workplaceMatchesStudentApprovedVisit(
        { source_registration_id: null, meta: { registrationId: regA } },
        new Set([regA]),
      ),
      true,
    );
  });

  it('rejects workplace from another student visit', () => {
    const other = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    assert.equal(
      workplaceMatchesStudentApprovedVisit(
        { source_registration_id: other, meta: {} },
        new Set([regA]),
      ),
      false,
    );
  });

  it('rejects workplace without registration link', () => {
    assert.equal(
      workplaceMatchesStudentApprovedVisit({ source_registration_id: null, meta: {} }, new Set([regA])),
      false,
    );
  });
});

describe('resolveLocationExperienceTarget', () => {
  const school = 'IR2O2O8O101O2020';
  const hostSchool = 'IR2O2O8O101O3030';
  const locId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

  it('blocks until a location is approved', () => {
    const r = resolveLocationExperienceTarget(null, [school]);
    assert.equal(r.ok, false);
    assert.equal(!r.ok && r.code, 'location');
    assert.equal(!r.ok && r.message, LOCATION_EXPERIENCE_MESSAGES.location);
  });

  it('outside school: publish-queue experience right after approval, no bank workplace required', () => {
    const r = resolveLocationExperienceTarget(
      {
        id: locId,
        school_org_path: school,
        org_name: 'شرکت نمونه',
        form_data: { workplaceLocationScope: 'outside_school' },
      },
      [school],
    );
    assert.equal(r.ok, true);
    assert.deepEqual(r.ok && r.target, {
      kind: 'workplace',
      locationScope: 'outside_school',
      locationRegistrationId: locId,
      schoolOrgPath: school,
      locationOrgName: 'شرکت نمونه',
    });
  });

  it('inside school: course experience without classification', () => {
    const r = resolveLocationExperienceTarget(
      {
        id: locId,
        school_org_path: school,
        org_name: 'هنرستان',
        form_data: { placementMode: 'inside_school_classify' },
      },
      [school],
    );
    assert.equal(r.ok && r.target.kind, 'course');
    assert.equal(r.ok && r.target.locationScope, 'inside_school');
  });

  it('missing form data defaults to outside school', () => {
    const r = resolveLocationExperienceTarget(
      { id: locId, school_org_path: school, org_name: '', form_data: null },
      [school],
    );
    assert.equal(r.ok && r.target.kind, 'workplace');
  });

  it('guest student: location of the host school is accepted when host is allowed', () => {
    const r = resolveLocationExperienceTarget(
      { id: locId, school_org_path: hostSchool, org_name: 'x', form_data: {} },
      [school, hostSchool],
    );
    assert.equal(r.ok, true);
    assert.equal(r.ok && r.target.schoolOrgPath, hostSchool);
  });

  it('rejects a location of a school the student does not belong to', () => {
    const r = resolveLocationExperienceTarget(
      { id: locId, school_org_path: hostSchool, org_name: 'x', form_data: {} },
      [school],
    );
    assert.equal(!r.ok && r.code, 'school_mismatch');
  });

  it('fails closed without any session school', () => {
    const r = resolveLocationExperienceTarget(
      { id: locId, school_org_path: school, org_name: 'x', form_data: {} },
      [],
    );
    assert.equal(!r.ok && r.code, 'school_mismatch');
  });
});

describe('checkLocationExperienceCaps', () => {
  const base = {
    activeTotal: 0,
    activeForLocation: 0,
    activeForWorkplace: 0,
    maxActivePerStudent: 5,
    maxActivePerWorkplacePerStudent: 1,
  };

  it('allows the first experience for the location', () => {
    assert.deepEqual(checkLocationExperienceCaps(base), { ok: true });
  });

  it('one experience per course/location', () => {
    const r = checkLocationExperienceCaps({ ...base, activeForLocation: 1 });
    assert.equal(!r.ok && r.code, 'duplicate');
  });

  it('an older experience already on the same bank workplace also counts', () => {
    const r = checkLocationExperienceCaps({ ...base, activeForWorkplace: 1 });
    assert.equal(!r.ok && r.code, 'duplicate');
  });

  it('respects the per-student cap', () => {
    const r = checkLocationExperienceCaps({ ...base, activeTotal: 5 });
    assert.equal(!r.ok && r.code, 'max_student');
  });
});

describe('activeStatusesForKind', () => {
  it('rejected rows never block a new experience', () => {
    assert.ok(!activeStatusesForKind('workplace').includes('rejected'));
    assert.ok(!activeStatusesForKind('course').includes('rejected'));
  });

  it('course rows are final once submitted; workplace rows stay active while published', () => {
    assert.deepEqual(activeStatusesForKind('course'), ['draft', 'submitted']);
    assert.deepEqual(activeStatusesForKind('workplace'), ['draft', 'pending_review', 'approved']);
  });
});

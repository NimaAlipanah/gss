import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classificationStaffSlotBlockedMessage,
  evaluateStudentClassificationGates,
  isClassificationStaffSlotTaken,
  resolveMajorGroupOk,
  resolveMissingApprovedLocation,
} from './classificationEligibilityRules.js';

test('resolveMajorGroupOk — key vs key match', () => {
  assert.equal(
    resolveMajorGroupOk({
      courseGroupKey: 'grp_17',
      studentGroupKey: 'grp_17',
      majorOk: false,
    }),
    true,
  );
});

test('resolveMajorGroupOk — does not treat Persian label as key match', () => {
  assert.equal(
    resolveMajorGroupOk({
      courseGroupKey: 'grp_17',
      studentGroupKey: 'برق',
      majorOk: false,
    }),
    false,
  );
});

test('resolveMajorGroupOk — majorOk can rescue when keys diverge', () => {
  assert.equal(
    resolveMajorGroupOk({
      courseGroupKey: 'grp_17',
      studentGroupKey: 'grp_99',
      majorOk: true,
    }),
    true,
  );
});

test('resolveMajorGroupOk — empty student key is not hard-fail', () => {
  assert.equal(
    resolveMajorGroupOk({
      courseGroupKey: 'grp_17',
      studentGroupKey: '',
      majorOk: false,
    }),
    true,
  );
});

test('evaluateStudentClassificationGates — majorOk soft: selectable when majorGroup matches', () => {
  const result = evaluateStudentClassificationGates({
    majorGroupOk: true,
    majorOk: false,
    gradeMatchesPermit: true,
    alreadyInOtherClass: false,
    locationFinalized: true,
    hasConsent: true,
  });
  assert.equal(result.selectable, true);
  assert.equal(result.ineligibilityReason, '');
});

test('evaluateStudentClassificationGates — majorGroup mismatch blocks selection', () => {
  const result = evaluateStudentClassificationGates({
    majorGroupOk: false,
    majorOk: true,
    gradeMatchesPermit: true,
    alreadyInOtherClass: false,
    locationFinalized: true,
    hasConsent: true,
  });
  assert.equal(result.selectable, false);
  assert.match(result.ineligibilityReason, /گروه رشته/);
});

test('evaluateStudentClassificationGates — grade soft: selectable despite grade mismatch', () => {
  const result = evaluateStudentClassificationGates({
    majorGroupOk: true,
    majorOk: true,
    gradeMatchesPermit: false,
    alreadyInOtherClass: false,
    locationFinalized: true,
    hasConsent: true,
  });
  assert.equal(result.selectable, true);
  assert.equal(result.matchScore, 80);
  assert.equal(result.matchBreakdown.grade, 0);
  assert.equal(result.ineligibilityReason, '');
});

test('evaluateStudentClassificationGates — missing location still selectable (soft)', () => {
  const result = evaluateStudentClassificationGates({
    majorGroupOk: true,
    majorOk: true,
    gradeMatchesPermit: true,
    alreadyInOtherClass: false,
    locationFinalized: false,
    hasConsent: true,
  });
  assert.equal(result.selectable, true);
  assert.equal(result.missingApprovedLocation, true);
  assert.equal(result.ineligibilityReason, '');
});

test('evaluateStudentClassificationGates — permit scope mismatch does not block selection', () => {
  const result = evaluateStudentClassificationGates({
    majorGroupOk: true,
    majorOk: true,
    gradeMatchesPermit: true,
    alreadyInOtherClass: false,
    locationFinalized: true,
    hasConsent: true,
  });
  assert.equal(result.selectable, true);
  assert.equal(result.missingApprovedLocation, false);
  assert.equal(result.ineligibilityReason, '');
});

test('evaluateStudentClassificationGates — missing consent still selectable (soft)', () => {
  const result = evaluateStudentClassificationGates({
    majorGroupOk: true,
    majorOk: true,
    gradeMatchesPermit: true,
    alreadyInOtherClass: false,
    locationFinalized: false,
    hasConsent: false,
  });
  assert.equal(result.selectable, true);
  assert.equal(result.missingApprovedLocation, true);
});

test('evaluateStudentClassificationGates — global student exclusivity', () => {
  const result = evaluateStudentClassificationGates({
    majorGroupOk: true,
    majorOk: true,
    gradeMatchesPermit: true,
    alreadyInOtherClass: true,
    assignedClassLabel: 'کلاس الف',
    locationFinalized: true,
    hasConsent: true,
  });
  assert.equal(result.selectable, false);
  assert.equal(result.missingApprovedLocation, false);
  assert.match(result.ineligibilityReason, /کلاس الف/);
});

test('evaluateStudentClassificationGates — prior internship course selection blocks grade 12', () => {
  const result = evaluateStudentClassificationGates({
    majorGroupOk: true,
    majorOk: true,
    gradeMatchesPermit: true,
    alreadyInOtherClass: false,
    locationFinalized: true,
    hasConsent: true,
    blockedPriorInternshipCourseSelection: true,
  });
  assert.equal(result.selectable, false);
  assert.equal(result.ineligibilityReason, 'انتخاب واحد ندارند');
});

test('evaluateStudentClassificationGates — prior selection takes precedence over soft flags', () => {
  const result = evaluateStudentClassificationGates({
    majorGroupOk: true,
    majorOk: false,
    gradeMatchesPermit: false,
    alreadyInOtherClass: false,
    locationFinalized: false,
    hasConsent: false,
    blockedPriorInternshipCourseSelection: true,
  });
  assert.equal(result.selectable, false);
  assert.equal(result.ineligibilityReason, 'انتخاب واحد ندارند');
});

test('resolveMissingApprovedLocation', () => {
  assert.equal(resolveMissingApprovedLocation({ locationFinalized: true }), false);
  assert.equal(resolveMissingApprovedLocation({ locationFinalized: false }), true);
});

test('classification staff global slot gate', () => {
  assert.equal(isClassificationStaffSlotTaken(0), false);
  assert.equal(isClassificationStaffSlotTaken(1), true);
  assert.match(classificationStaffSlotBlockedMessage(), /یک کلاس فعال/);
});

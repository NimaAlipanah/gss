import assert from 'node:assert/strict';
import test from 'node:test';
import { assertStudentLocationStatusTransition } from './locationRegistrationStatusGuard.js';

test('assertStudentLocationStatusTransition — draft from null allowed', () => {
  assert.equal(assertStudentLocationStatusTransition(null, 'draft').ok, true);
});

test('assertStudentLocationStatusTransition — submit from draft allowed', () => {
  assert.equal(assertStudentLocationStatusTransition('draft', 'submitted').ok, true);
});

test('assertStudentLocationStatusTransition — resubmit from returned allowed', () => {
  assert.equal(assertStudentLocationStatusTransition('returned', 'submitted').ok, true);
});

test('assertStudentLocationStatusTransition — overwrite approved blocked', () => {
  const out = assertStudentLocationStatusTransition('approved', 'submitted');
  assert.equal(out.ok, false);
});

test('assertStudentLocationStatusTransition — overwrite rejected blocked', () => {
  const out = assertStudentLocationStatusTransition('rejected', 'draft');
  assert.equal(out.ok, false);
});

test('assertStudentLocationStatusTransition — edit while submitted blocked', () => {
  const out = assertStudentLocationStatusTransition('submitted', 'draft');
  assert.equal(out.ok, false);
});

test('assertStudentLocationStatusTransition — invalid target status blocked', () => {
  const out = assertStudentLocationStatusTransition('draft', 'approved');
  assert.equal(out.ok, false);
});

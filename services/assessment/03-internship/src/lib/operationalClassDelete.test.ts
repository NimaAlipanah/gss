import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertOperationalClassDeletable,
  isOperationalClassDraftRow,
  isOperationalClassSoftDeletableRow,
} from './operationalClassDelete.js';

test('isOperationalClassDraftRow — فقط status=draft و incomplete', () => {
  assert.equal(
    isOperationalClassDraftRow({ status: 'draft', classification_complete: false, created_by: null }),
    true,
  );
  assert.equal(
    isOperationalClassDraftRow({ status: 'draft', classification_complete: true, created_by: null }),
    false,
  );
  assert.equal(
    isOperationalClassDraftRow({ status: 'active', classification_complete: false, created_by: null }),
    false,
  );
});

test('isOperationalClassSoftDeletableRow — فقط active + complete', () => {
  assert.equal(
    isOperationalClassSoftDeletableRow({
      status: 'active',
      classification_complete: true,
      created_by: null,
    }),
    true,
  );
  assert.equal(
    isOperationalClassSoftDeletableRow({
      status: 'draft',
      classification_complete: true,
      created_by: null,
    }),
    false,
  );
  assert.equal(
    isOperationalClassSoftDeletableRow({
      status: 'active',
      classification_complete: false,
      created_by: null,
    }),
    false,
  );
  assert.equal(
    isOperationalClassSoftDeletableRow({
      status: 'deleted',
      classification_complete: true,
      created_by: null,
    }),
    false,
  );
});

test('assertOperationalClassDeletable — پیش‌نویس hard delete', () => {
  const gate = assertOperationalClassDeletable(
    { status: 'draft', classification_complete: false, created_by: 'u1' },
    'u1',
  );
  assert.equal(gate.ok, true);
  if (gate.ok) assert.equal(gate.mode, 'hard_draft');
});

test('assertOperationalClassDeletable — کلاس تکمیل‌شده soft delete', () => {
  const gate = assertOperationalClassDeletable(
    { status: 'active', classification_complete: true, created_by: 'u1' },
    'manager2',
    { allowSchoolStaff: true },
  );
  assert.equal(gate.ok, true);
  if (gate.ok) assert.equal(gate.mode, 'soft_completed');
});

test('assertOperationalClassDeletable — قبلاً deleted', () => {
  const gate = assertOperationalClassDeletable(
    { status: 'deleted', classification_complete: true, created_by: 'u1' },
    'u1',
  );
  assert.equal(gate.ok, false);
  if (!gate.ok) assert.equal(gate.status, 409);
});

test('assertOperationalClassDeletable — staff مدرسه می‌تواند پیش‌نویس همکار را حذف کند', () => {
  const gate = assertOperationalClassDeletable(
    { status: 'draft', classification_complete: false, created_by: 'u1' },
    'manager2',
    { allowSchoolStaff: true },
  );
  assert.equal(gate.ok, true);
});

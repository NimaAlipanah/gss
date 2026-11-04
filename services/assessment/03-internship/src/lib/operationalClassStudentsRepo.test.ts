import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeStudentUserIds } from './operationalClassStudentsRepo.js';

test('normalizeStudentUserIds — dedupe و trim', () => {
  assert.deepEqual(normalizeStudentUserIds([' a ', 'a', '', 'b', 'b']), ['a', 'b']);
  assert.deepEqual(normalizeStudentUserIds(null), []);
  assert.deepEqual(normalizeStudentUserIds('x'), []);
});

test('normalizeStudentUserIds — ترتیب پایدار اولین رخداد', () => {
  assert.deepEqual(normalizeStudentUserIds(['z', 'a', 'z', 'a', 'm']), ['z', 'a', 'm']);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizePermitNumber } from './permitVerification.js';

test('normalizePermitNumber converts Persian digits in permit codes', () => {
  assert.equal(
    normalizePermitNumber('INT-۱۴۰۵-۴۶B۴F۷۰۵-۹۳۷۰'),
    'INT-1405-46B4F705-9370',
  );
  assert.equal(normalizePermitNumber('int-1405-46b4f705-9370'), 'INT-1405-46B4F705-9370');
});

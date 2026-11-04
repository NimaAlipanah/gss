import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  nationalIdFormatMessage,
  nationalIdLookupCandidates,
  normalizeNationalIdDigits,
  pickSidaStudentIdentityCode,
  resolveNationalId10,
  resolveSidaStudentIdentityCode,
  sidaStudentIdentityFormatMessage,
} from './nationalIdDigits.js';

describe('nationalIdDigits', () => {
  it('converts Persian and Arabic digits to English', () => {
    assert.equal(normalizeNationalIdDigits('۰۰۱۲۳۴۵۶۷۸'), '0012345678');
    assert.equal(normalizeNationalIdDigits('٠٠١٢٣٤٥٦٧٨'), '0012345678');
  });

  it('strips spaces, dashes and extra letters', () => {
    assert.equal(normalizeNationalIdDigits('001-234 5678x'), '0012345678');
  });

  it('resolves 10-digit id as-is', () => {
    assert.equal(resolveNationalId10('۰۰۱۲۳۴۵۶۷۸'), '0012345678');
    assert.deepEqual(nationalIdLookupCandidates('0012345678'), ['0012345678']);
  });

  it('pads a 9-digit id with a leading zero', () => {
    assert.deepEqual(nationalIdLookupCandidates('012345678'), ['0012345678']);
    assert.equal(resolveNationalId10('۱۲۳۴۵۶۷۸۹'), '0123456789');
  });

  it('does not pad an 8-digit student code into a fake national id', () => {
    assert.deepEqual(nationalIdLookupCandidates('12345678'), []);
    assert.equal(resolveNationalId10('12345678'), '');
    assert.match(nationalIdFormatMessage('12345678'), /کد هنرجو/);
  });

  it('keeps foreign unique codes of 8 to 12 digits for SIDA StudentId', () => {
    assert.equal(resolveSidaStudentIdentityCode('۹۴۲۴۴۵۹۲۶۵'), '9424459265');
    assert.equal(resolveSidaStudentIdentityCode('12345678'), '12345678');
    assert.equal(resolveSidaStudentIdentityCode('12345678901'), '12345678901');
    assert.equal(resolveSidaStudentIdentityCode('123456789012'), '123456789012');
    assert.equal(resolveSidaStudentIdentityCode('1234567890123'), '');
    assert.match(sidaStudentIdentityFormatMessage('1234567890123'), /۱۲ رقم/);
  });

  it('prefers an untruncated unique code over a 10-digit fallback', () => {
    assert.equal(
      pickSidaStudentIdentityCode('9990005028', '123456789012'),
      '123456789012',
    );
    assert.equal(pickSidaStudentIdentityCode('12345678', '9990005028'), '9990005028');
    assert.equal(pickSidaStudentIdentityCode('', '۱۲۳۴۵۶۷۸'), '12345678');
  });
});

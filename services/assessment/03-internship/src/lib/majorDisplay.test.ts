import assert from 'node:assert/strict';
import test from 'node:test';
import { applyMajorDisplay, formatMajorCodeWithTitle } from './majorDisplay.js';

test('formatMajorCodeWithTitle — بدون عنوان، رشته + کد را نشان می‌دهد نه فقط کد', () => {
  assert.equal(formatMajorCodeWithTitle('71510'), 'رشته 71510');
  assert.equal(formatMajorCodeWithTitle('71510', ''), 'رشته 71510');
  assert.equal(formatMajorCodeWithTitle('71510', '71510'), 'رشته 71510');
  assert.equal(formatMajorCodeWithTitle('71510', 'رشته 71510'), 'رشته 71510');
});

test('formatMajorCodeWithTitle — عنوان واقعی را با کد ترکیب می‌کند', () => {
  assert.equal(formatMajorCodeWithTitle('71510', 'الکترونیک'), 'الکترونیک / 71510');
  assert.equal(formatMajorCodeWithTitle('71510', 'الکترونیک 71510'), 'الکترونیک 71510');
});

test('applyMajorDisplay — از نقشهٔ نمایش استفاده می‌کند و بدون نقشه کد خام برنمی‌گرداند', () => {
  assert.equal(applyMajorDisplay('71510', { '71510': 'ماشين ابزار / 71510' }), 'ماشين ابزار / 71510');
  assert.equal(applyMajorDisplay('71510', {}), 'رشته 71510');
});

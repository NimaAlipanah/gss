import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isLikelyRealSidaStudentPhoto,
  SIDA_MIN_REAL_PHOTO_BYTES,
} from './sidaStudentPhotoUrl.js';

test('isLikelyRealSidaStudentPhoto — rejects tiny placeholder', () => {
  const tiny = Buffer.alloc(800, 0xff);
  assert.equal(isLikelyRealSidaStudentPhoto(tiny, 'image/jpeg'), false);
});

test('isLikelyRealSidaStudentPhoto — accepts real-sized jpeg', () => {
  const real = Buffer.alloc(SIDA_MIN_REAL_PHOTO_BYTES + 100, 0xff);
  assert.equal(isLikelyRealSidaStudentPhoto(real, 'image/jpeg'), true);
});

test('isLikelyRealSidaStudentPhoto — rejects non-image content-type', () => {
  const real = Buffer.alloc(SIDA_MIN_REAL_PHOTO_BYTES + 100, 0xff);
  assert.equal(isLikelyRealSidaStudentPhoto(real, 'application/json'), false);
});

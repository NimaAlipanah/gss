import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveInternshipPortraitDisplayUrl,
  toSameOriginFileGetUrl,
} from './internshipPortraitDisplayUrl.js';

test('toSameOriginFileGetUrl — relative file-get path', () => {
  assert.equal(
    toSameOriginFileGetUrl('/core-api/v1/idm-panel/file-get/users-drive/Uk7w7d4kn5ac/mtib9oj4-6yb.jpg'),
    '/core-api/v1/idm-panel/file-get/users-drive/Uk7w7d4kn5ac/mtib9oj4-6yb.jpg',
  );
});

test('toSameOriginFileGetUrl — absolute dana URL', () => {
  assert.equal(
    toSameOriginFileGetUrl(
      'https://dana.medu.ir/core-api/v1/idm-panel/file-get/users-drive/U1orgf90dpw5019/mrg8qbo1-1wc.jpg',
    ),
    '/core-api/v1/idm-panel/file-get/users-drive/U1orgf90dpw5019/mrg8qbo1-1wc.jpg',
  );
});

test('toSameOriginFileGetUrl — fava storageKey prefix', () => {
  assert.equal(
    toSameOriginFileGetUrl('f@#DRFB#/users-drive/Uk7w7d4kn5ac/mtib9oj4-6yb.jpg'),
    '/core-api/v1/idm-panel/file-get/users-drive/Uk7w7d4kn5ac/mtib9oj4-6yb.jpg',
  );
});

test('resolveInternshipPortraitDisplayUrl — keeps data URL', () => {
  const dataUrl = 'data:image/jpeg;base64,/9j/4AAQ';
  assert.equal(resolveInternshipPortraitDisplayUrl(dataUrl), dataUrl);
});

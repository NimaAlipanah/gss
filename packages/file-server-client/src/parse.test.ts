import { describe, expect, it } from 'vitest';
import {
  buildFavaFileGetUrl,
  ensureFavaFilesListStorageKey,
  extractFavaDrivePathFromStorageKey,
  extractUploadedFileUrl,
  isLoginRequiredResponse,
  loginRequiredMessage,
  parseFavaDeleteResponse,
  parseFavaUploadResponse,
} from './parse';

const BASE = 'https://fava.edus.ir';

const SUCCESS_PAYLOAD = {
  Result: {
    filesList: ['f@#DRFB#/users-drive/Uk7w7d4kn5ac/mph0zii6-7a1.jpg'],
    IsUserLogin: true,
    IsOrgLogin: false,
    IsLogin: false,
    LoginUser: { username: 'cll:k7w7d4kn.5ac' },
    serverMessage: { text: 'آپلود فایل  با موفقیت انجام شد', type: 'success' },
  },
};

describe('file-server-client parse (fava)', () => {
  it('does not treat successful upload as login required', () => {
    expect(isLoginRequiredResponse(SUCCESS_PAYLOAD)).toBe(false);
  });

  it('detects login required when needToLogin', () => {
    expect(
      isLoginRequiredResponse({
        Result: { needToLogin: true, IsUserLogin: false },
      }),
    ).toBe(true);
  });

  it('login message on bina mentions SSO/file server, not fava login', () => {
    const msg = loginRequiredMessage(
      { Result: { needToLogin: true, IsUserLogin: false } },
      { uploadBaseUrl: 'https://bina.medu.ir' },
    );
    expect(msg).toContain('needToLogin');
    expect(msg).not.toContain('fava.edus.ir');
  });

  it('parses filesList into file-get display URL', () => {
    const parsed = parseFavaUploadResponse(SUCCESS_PAYLOAD, BASE);
    expect(parsed.storageKey).toBe('f@#DRFB#/users-drive/Uk7w7d4kn5ac/mph0zii6-7a1.jpg');
    expect(parsed.displayUrl).toBe(
      'https://fava.edus.ir/core-api/v1/idm-panel/file-get/users-drive/Uk7w7d4kn5ac/mph0zii6-7a1.jpg',
    );
  });

  it('buildFavaFileGetUrl matches inbox app link', () => {
    expect(
      buildFavaFileGetUrl(
        BASE,
        'f@#DRFB#/users-drive/Uk7w7d4kn5ac/mph0zii6-7a1.jpg',
      ),
    ).toBe(
      'https://fava.edus.ir/core-api/v1/idm-panel/file-get/users-drive/Uk7w7d4kn5ac/mph0zii6-7a1.jpg',
    );
  });

  it('extractUploadedFileUrl prefers filesList', () => {
    expect(extractUploadedFileUrl(SUCCESS_PAYLOAD, BASE)).toBe(
      'https://fava.edus.ir/core-api/v1/idm-panel/file-get/users-drive/Uk7w7d4kn5ac/mph0zii6-7a1.jpg',
    );
  });

  it('ensureFavaFilesListStorageKey adds prefix for users-drive paths', () => {
    expect(ensureFavaFilesListStorageKey('users-drive/Uk664y4z4zh/a.png')).toBe(
      'f@#DRFB#/users-drive/Uk664y4z4zh/a.png',
    );
  });

  it('extractFavaDrivePathFromStorageKey reads bucket segment', () => {
    expect(
      extractFavaDrivePathFromStorageKey(
        'f@#DRFB#/users-drive/Uk664y4z4zh/kzjqyyre-78q.png',
      ),
    ).toBe('Uk664y4z4zh');
  });

  it('parseFavaDeleteResponse accepts Result.done', () => {
    expect(
      parseFavaDeleteResponse({
        Result: {
          done: true,
          serverMessage: { text: 'فایل به سطل بازیافت انتقال یافت.', type: 'success' },
        },
      }),
    ).toEqual({
      done: true,
      serverMessage: 'فایل به سطل بازیافت انتقال یافت.',
    });
  });

  it('parseFavaDeleteResponse treats in-trash as already deleted', () => {
    expect(
      parseFavaDeleteResponse({
        Result: {
          done: false,
          status: 'in-trash',
          serverMessage: { text: 'فایل در سطل بازیافت است.', type: 'error' },
        },
      }),
    ).toEqual({
      done: true,
      serverMessage: 'فایل در سطل بازیافت است.',
    });
  });
});

import { describe, expect, it } from 'vitest';
import {
  resolveReturnToPath,
  shouldShowPasswordLoginUi,
  externalSsoStartUrl,
} from './loginPortalUtils';

describe('loginPortalUtils', () => {
  it('resolveReturnToPath keeps same-origin relative paths', () => {
    expect(resolveReturnToPath('/student-pre-registration/dashboard')).toBe('/student-pre-registration/dashboard');
  });

  it('externalSsoStartUrl encodes returnTo', () => {
    const url = externalSsoStartUrl(
      { id: 'my-medu', displayName: 'my', startPath: '/api/v1/sso/external/my-medu/start' },
      '/improvement/registration',
    );
    expect(url).toContain('returnTo=%2Fimprovement%2Fregistration');
  });

  it('shouldShowPasswordLoginUi is false in production builds', () => {
    expect(shouldShowPasswordLoginUi(true)).toBe(!import.meta.env.PROD);
  });
});

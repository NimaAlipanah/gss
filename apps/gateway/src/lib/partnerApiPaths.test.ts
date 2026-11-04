import { describe, expect, it } from 'vitest';
import { isPartnerApiPublicPath } from './partnerApiPaths';

describe('isPartnerApiPublicPath', () => {
  it('allows general /partner routes for any service key', () => {
    expect(
      isPartnerApiPublicPath('/api/v1/student-pre-registration/partner/auth/token'),
    ).toBe(true);
    expect(
      isPartnerApiPublicPath(
        '/api/v1/student-pre-registration/partner/finalized-for-classification',
      ),
    ).toBe(true);
    expect(isPartnerApiPublicPath('/api/v1/internship/partner/something')).toBe(true);
    expect(isPartnerApiPublicPath('/api/v1/savabegh/partner')).toBe(true);
    expect(isPartnerApiPublicPath('/api/v1/savabegh/partner/')).toBe(true);
  });

  it('does not open normal product APIs or lookalike paths', () => {
    expect(isPartnerApiPublicPath('/api/v1/student-pre-registration/cases')).toBe(false);
    expect(isPartnerApiPublicPath('/api/v1/student-pre-registration/sida/x')).toBe(false);
    expect(isPartnerApiPublicPath('/api/v1/student-pre-registration/partnership')).toBe(false);
    expect(isPartnerApiPublicPath('/api/v1/sso/login')).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import {
  householdInquirySubjectsAllSucceeded,
  isShahedInquirySuccessfulForFinalize,
  isShahedScoringRowFromInquiry,
} from './shahedInquirySuccess.js';

function subject(
  role: string,
  outcome: 'SUCCESS' | 'FAILED' | 'SKIPPED',
  skipped = outcome === 'SKIPPED',
) {
  return { role, outcome, skipped };
}

describe('isShahedInquirySuccessfulForFinalize', () => {
  it('requires SUCCESS status and full household SUCCESS', () => {
    expect(
      isShahedInquirySuccessfulForFinalize({
        shahedInquiryStatus: 'SUCCESS',
        shahedInquiryBundle: {
          subjects: [
            subject('student', 'SUCCESS'),
            subject('father', 'SUCCESS'),
            subject('mother', 'SUCCESS'),
          ],
        },
      }),
    ).toBe(true);
  });

  it('rejects findings-only UI success without SUCCESS status', () => {
    expect(
      isShahedInquirySuccessfulForFinalize({
        shahedInquiryStatus: 'UNKNOWN',
        shahedInquiryBundle: {
          subjects: [
            subject('student', 'SUCCESS'),
            subject('father', 'SUCCESS'),
            subject('mother', 'SUCCESS'),
          ],
        },
      }),
    ).toBe(false);
  });

  it('rejects SUCCESS status without complete household bundle', () => {
    expect(
      isShahedInquirySuccessfulForFinalize({
        shahedInquiryStatus: 'SUCCESS',
        shahedInquiryBundle: {
          subjects: [subject('student', 'SUCCESS'), subject('father', 'SUCCESS')],
        },
      }),
    ).toBe(false);
    expect(isShahedInquirySuccessfulForFinalize({ shahedInquiryStatus: 'SUCCESS' })).toBe(false);
  });

  it('rejects skipped parent even if status says SUCCESS', () => {
    expect(
      householdInquirySubjectsAllSucceeded([
        subject('student', 'SUCCESS'),
        subject('father', 'SKIPPED'),
        subject('mother', 'SUCCESS'),
      ]),
    ).toBe(false);
  });
});

describe('isShahedScoringRowFromInquiry', () => {
  it('detects inquiry source', () => {
    expect(isShahedScoringRowFromInquiry({ source: 'INQUIRY' })).toBe(true);
    expect(isShahedScoringRowFromInquiry({ source: 'SELF' })).toBe(false);
    expect(isShahedScoringRowFromInquiry({})).toBe(false);
  });
});

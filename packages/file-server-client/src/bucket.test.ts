import { describe, expect, it } from 'vitest';
import { personRandIdToFavaPersonalDriveBucket, resolveUploadBucket } from './bucket';

describe('personRandIdToFavaPersonalDriveBucket', () => {
  it('maps cll rand_id to fava personal drive id', () => {
    expect(personRandIdToFavaPersonalDriveBucket('cll:k7w7d4kn.5ac')).toBe('Uk7w7d4kn5ac');
  });
});

describe('resolveUploadBucket', () => {
  it('uses app folder when target is app-folder', () => {
    expect(
      resolveUploadBucket({
        uploadTarget: 'app-folder',
        override: 'FILESmeduF1F2F1',
      }),
    ).toBe('FILESmeduF1F2F1');
  });

  it('uses personal drive from personRandId', () => {
    expect(
      resolveUploadBucket({
        uploadTarget: 'personal',
        personRandId: 'cll:k7w7d4kn.5ac',
      }),
    ).toBe('Uk7w7d4kn5ac');
  });
});

import { describe, expect, it } from 'vitest';
import {
  syncShahedComputedScoreFields,
  type FormScoringPayloadKeys,
} from './serverValidation.js';
import type { FormScoringSpecExtension } from './types.js';

const keys: FormScoringPayloadKeys = {
  scoringBlock: 'formScoring',
  activityScore: 'shahedActivityScore',
  combinedScore: 'shahedCombinedScore',
  quotaType: 'shahedQuotaType',
  documents: 'shahedDocuments',
};

const spec: FormScoringSpecExtension = {
  schemaVersion: 3,
  title: 't',
  criteria: [
    {
      id: 'c1',
      sectionId: 's1',
      labelFa: 'نوه',
      pointsPerUnit: 900,
      maxUnits: 2,
      maxLinePoints: 1800,
      inputUnit: 'DISCRETE',
    },
  ],
  capGroups: [],
  sections: [{ id: 's1', titleFa: 's' }],
};

describe('syncShahedComputedScoreFields', () => {
  it('does not add hardcoded quota base points to the table total', () => {
    const out = syncShahedComputedScoreFields(
      {
        shahedQuotaType: 'SHAHID_GRANDCHILD',
        formScoring: { rows: { c1: { quantity: 2 } } },
      },
      spec,
      keys,
      [{ id: 'SHAHID_GRANDCHILD', score: 70 }],
    );
    expect(out.shahedActivityScore).toBe(1800);
    expect(out.shahedCombinedScore).toBe(1800);
    expect(out.shahedScore).toBe(1800);
  });
});

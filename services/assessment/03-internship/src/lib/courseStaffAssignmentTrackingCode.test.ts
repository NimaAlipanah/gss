import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildStaffAssignmentTrackingCode } from './courseStaffAssignmentProfileRepo.js';

describe('buildStaffAssignmentTrackingCode', () => {
  it('builds STA-{year}-{8 hex} from uuid', () => {
    const code = buildStaffAssignmentTrackingCode('3590ce45-240d-49df-9ce2-4378bac5deb6');
    assert.match(code, /^STA-\d{4}-3590CE45$/);
  });

  it('handles empty id', () => {
    const code = buildStaffAssignmentTrackingCode('');
    assert.match(code, /^STA-\d{4}$/);
  });
});

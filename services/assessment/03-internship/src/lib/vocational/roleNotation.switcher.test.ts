import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isInternshipRelevantRoleNotation } from './roleNotation.js';

describe('isInternshipRelevantRoleNotation — switcher gate', () => {
  it('keeps internship roles and rejects foreign app roles from Gateway dump', () => {
    assert.equal(isInternshipRelevantRoleNotation('roles.admin@IR2O2O9OcOaa'), true);
    assert.equal(
      isInternshipRelevantRoleNotation('apps.internship.roles.region-expert@IR2O2O9Oc'),
      true,
    );
    assert.equal(isInternshipRelevantRoleNotation('apps.pre-register.roles.hq-manager@IR202'), false);
    assert.equal(isInternshipRelevantRoleNotation('apps.improvement.roles.graduate@IR202'), false);
    assert.equal(isInternshipRelevantRoleNotation('apps.outsourcing.roles.hq-expert@IR202'), false);
    assert.equal(isInternshipRelevantRoleNotation('apps.orgpm.roles.orgpm:report_viewer@IR202'), false);
    assert.equal(isInternshipRelevantRoleNotation('apps.neshan.roles.10000540@IR202'), false);
  });
});

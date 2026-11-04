import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveClassificationWorkshopExpertId } from './classificationWorkshopExpertPolicy.js';

test('disabled workshop selection ignores a new requested person', () => {
  assert.equal(
    resolveClassificationWorkshopExpertId({
      locationScope: 'outside_school',
      requestedId: 'new-workshop-person',
      existingId: '',
    }),
    '',
  );
});

test('disabled workshop selection preserves an existing outside assignment', () => {
  assert.equal(
    resolveClassificationWorkshopExpertId({
      locationScope: 'outside_school',
      requestedId: 'different-person',
      existingId: 'existing-workshop-person',
    }),
    'existing-workshop-person',
  );
});

test('inside classification always strips workshop expert', () => {
  assert.equal(
    resolveClassificationWorkshopExpertId({
      locationScope: 'inside_school',
      requestedId: 'requested-person',
      existingId: 'existing-person',
    }),
    '',
  );
});

test('policy can be re-enabled explicitly later', () => {
  assert.equal(
    resolveClassificationWorkshopExpertId({
      locationScope: 'outside_school',
      requestedId: 'new-workshop-person',
      existingId: '',
      selectionEnabled: true,
    }),
    'new-workshop-person',
  );
});

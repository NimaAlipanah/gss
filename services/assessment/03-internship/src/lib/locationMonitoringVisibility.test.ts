import assert from 'node:assert/strict';
import test from 'node:test';
import { LOCATION_MONITORING_VISIBLE_SQL } from './locationMonitoringVisibility.js';

test('LOCATION_MONITORING_VISIBLE_SQL — non-draft rows visible', () => {
  assert.match(LOCATION_MONITORING_VISIBLE_SQL, /lr\.status\s*<>\s*'draft'/);
});

test('LOCATION_MONITORING_VISIBLE_SQL — draft with active flow instance visible for HQ monitoring', () => {
  assert.match(LOCATION_MONITORING_VISIBLE_SQL, /flow_instance_id/);
});

test('LOCATION_MONITORING_VISIBLE_SQL — cancelled guest-void rows stay out of live monitoring', () => {
  assert.match(LOCATION_MONITORING_VISIBLE_SQL, /cancelled/);
});

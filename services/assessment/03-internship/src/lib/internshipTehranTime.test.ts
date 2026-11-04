import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeFlowOrchestratorInstant,
  normalizeInternshipInstant,
  resolveFlowOrchestratorWallInstant,
} from './internshipTehranTime.js';

test('normalizeInternshipInstant — wall-clock TIMESTAMP بدون TZ = ساعت تهران', () => {
  const iso = normalizeInternshipInstant('2026-07-07 21:03:06');
  assert.equal(iso, '2026-07-07T21:03:06+03:30');
});

test('normalizeInternshipInstant — Date از node-pg با PG Asia/Tehran (instant واقعی)', () => {
  const pgLike = new Date('2026-07-07T17:33:06.392Z');
  const iso = normalizeInternshipInstant(pgLike);
  assert.equal(iso, '2026-07-07T21:03:06+03:30');
});

test('normalizeInternshipInstant — ISO با Z → offset تهران', () => {
  const iso = normalizeInternshipInstant('2026-07-04T11:43:28.000Z');
  assert.equal(iso, '2026-07-04T15:13:28+03:30');
});

test('normalizeFlowOrchestratorInstant — wall UTC بدون TZ (پیش‌فرض)', () => {
  const iso = normalizeFlowOrchestratorInstant('2026-07-04 15:13:28');
  assert.equal(iso, '2026-07-04T15:13:28.000Z');
});

test('normalizeFlowOrchestratorInstant — wall Tehran با env=0', () => {
  const prev = process.env.INTERNSHIP_FLOW_ORCHESTRATOR_WALL_UTC;
  process.env.INTERNSHIP_FLOW_ORCHESTRATOR_WALL_UTC = '0';
  try {
    const iso = normalizeFlowOrchestratorInstant('2026-07-07 07:14:42');
    assert.equal(iso, '2026-07-07T07:14:42+03:30');
  } finally {
    if (prev === undefined) delete process.env.INTERNSHIP_FLOW_ORCHESTRATOR_WALL_UTC;
    else process.env.INTERNSHIP_FLOW_ORCHESTRATOR_WALL_UTC = prev;
  }
});

test('normalizeFlowOrchestratorInstant — ISO Z → offset تهران (+03:30)', () => {
  const iso = normalizeFlowOrchestratorInstant('2026-07-07T15:01:44.128Z');
  assert.equal(iso, '2026-07-07T18:31:44+03:30');
});

test('resolveFlowOrchestratorWallInstant — wall تهران (START)', () => {
  const iso = resolveFlowOrchestratorWallInstant('2026-07-07 07:14:42.968');
  assert.equal(iso, '2026-07-07T07:14:42+03:30');
});

test('resolveFlowOrchestratorWallInstant — wall UTC + API flow-runtime', () => {
  const iso = resolveFlowOrchestratorWallInstant(
    '2026-07-07 18:31:44.128',
    '2026-07-07T15:01:44.128Z',
  );
  assert.equal(iso, '2026-07-07T22:01:44+03:30');
});
